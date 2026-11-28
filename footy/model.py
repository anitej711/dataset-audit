"""A10: pre-match prediction. Same design as the notebook (Section 6).

Leakage rules, each enforced by an assertion:
  1. features use only matches strictly earlier than the one predicted
  2. training seasons end before the test season
  3. imputation/scaling are fitted inside the pipeline on training data only
  4. betting odds are never features (benchmark only)
"""
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .config import CURRENT_START_YEAR, season_label
from .stats import wilson

K_ELO, HFA, CARRY = 20, 60, 0.8          # fixed in advance, not tuned on test seasons
FORM_COLS = ["pts", "gf", "ga", "sotf", "sota"]
FEATURES = ["elo_diff"] + [f"d_{c}" for c in FORM_COLS]
CLASSES = ["H", "D", "A"]
TEST_YEARS = list(range(2019, 2026))
TRAIN_FROM = 2001


def elo_ratings(P: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, dict, dict]:
    """Pre-match Elo for every row of P (sorted by date).

    Returns (home pre-match, away pre-match, current ratings, {start_year: {team: end-of-season rating}}).
    """
    ratings, prev_teams, season_end = {}, [], {}
    elo_h, elo_a = np.zeros(len(P)), np.zeros(len(P))
    for _, season in P.groupby("start_year", sort=True):
        teams = set(season.HomeTeam) | set(season.AwayTeam)      # known from the fixture list
        if prev_teams:
            newcomer = np.mean(sorted(ratings[t] for t in prev_teams)[:3])
            ratings = {t: 1500 + CARRY * (r - 1500) for t, r in ratings.items()}
            for t in teams - set(prev_teams):
                ratings[t] = newcomer
        else:
            ratings = {t: 1500.0 for t in teams}
        for i, r in season.iterrows():
            rh, ra = ratings[r.HomeTeam], ratings[r.AwayTeam]
            elo_h[i], elo_a[i] = rh, ra                            # recorded BEFORE the update
            exp_h = 1 / (1 + 10 ** ((ra - (rh + HFA)) / 400))
            s = 1.0 if r.FTR == "H" else 0.5 if r.FTR == "D" else 0.0
            ratings[r.HomeTeam], ratings[r.AwayTeam] = rh + K_ELO * (s - exp_h), ra - K_ELO * (s - exp_h)
        prev_teams = list(teams)
        season_end[int(season.start_year.iloc[0])] = {t: ratings[t] for t in teams}
    return elo_h, elo_a, ratings, season_end


def team_long(P: pd.DataFrame) -> pd.DataFrame:
    """One row per team per match, with shots on target set missing where shots_valid is False."""
    sot_h = np.where(P.shots_valid, P.HST, np.nan)
    sot_a = np.where(P.shots_valid, P.AST, np.nan)
    return pd.concat([
        pd.DataFrame({"mid": P.index, "date": P.date, "team": P.HomeTeam, "pts": P.home_pts, "gf": P.FTHG, "ga": P.FTAG, "sotf": sot_h, "sota": sot_a}),
        pd.DataFrame({"mid": P.index, "date": P.date, "team": P.AwayTeam, "pts": P.away_pts, "gf": P.FTAG, "ga": P.FTHG, "sotf": sot_a, "sota": sot_h}),
    ]).sort_values(["team", "date"])


def build_features(matches: pd.DataFrame) -> pd.DataFrame:
    """Add Elo and rolling-form features (home − away) to every match."""
    P = matches.sort_values(["date", "source_line"]).reset_index(drop=True).copy()
    eh, ea, _, _ = elo_ratings(P)
    P["elo_home"], P["elo_away"], P["elo_diff"] = eh, ea, eh - ea
    tl = team_long(P)
    grp = tl.groupby("team")
    for c in FORM_COLS:
        tl[f"r_{c}"] = grp[c].transform(lambda s: s.shift(1).rolling(5, min_periods=3).mean())
    tl["last_used_date"] = grp["date"].shift(1)
    used = tl.last_used_date.notna()
    assert (tl.loc[used, "last_used_date"] < tl.loc[used, "date"]).all(), "leakage: a feature uses a same-day/future match"
    roll = tl.set_index(["mid", "team"])[[f"r_{c}" for c in FORM_COLS]]
    for side, col in [("h", "HomeTeam"), ("a", "AwayTeam")]:
        vals = roll.reindex(pd.MultiIndex.from_arrays([P.index, P[col]])).to_numpy()
        for j, c in enumerate(FORM_COLS):
            P[f"{side}_{c}"] = vals[:, j]
    for c in FORM_COLS:
        P[f"d_{c}"] = P[f"h_{c}"] - P[f"a_{c}"]
    assert not any(k in f for f in FEATURES for k in ("B365", "Avg", "odds")), "odds must never be features"
    return P


def make_model():
    return make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression(max_iter=2000))


def _ordered_proba(model, X) -> np.ndarray:
    raw = model.predict_proba(X)
    return raw[:, [list(model.classes_).index(c) for c in CLASSES]]


def metrics_for(prob: np.ndarray, y) -> dict:
    y = np.asarray(y)
    o = np.column_stack([(y == c).astype(float) for c in CLASSES])
    cum_p, cum_o = np.cumsum(prob, 1)[:, :2], np.cumsum(o, 1)[:, :2]
    return {"log_loss": float(-np.mean(np.log(np.clip((prob * o).sum(1), 1e-12, 1)))),
            "rps": float(np.mean(((cum_p - cum_o) ** 2).sum(1) / 2)),
            "brier": float(np.mean(((prob - o) ** 2).sum(1))),
            "accuracy": float(np.mean(prob.argmax(1) == o.argmax(1)))}


def walk_forward(P: pd.DataFrame, test_years=TEST_YEARS) -> pd.DataFrame:
    """Train on TRAIN_FROM..t-1, predict season t, for every t. Returns one row per match per model."""
    out = []
    for t in test_years:
        train = P[(P.start_year >= TRAIN_FROM) & (P.start_year < t)]
        test = P[P.start_year == t]
        assert train.start_year.max() < t, "training data overlaps the test season"
        assert (test.start_year < CURRENT_START_YEAR).all(), "the current season is never evaluated"
        base = train.FTR.value_counts(normalize=True).reindex(CLASSES).values
        probs = {"Base rates": np.tile(base, (len(test), 1))}
        for name, cols in [("Elo only", ["elo_diff"]), ("Elo + form", FEATURES)]:
            m = make_model().fit(train[cols], train.FTR)
            probs[name] = _ordered_proba(m, test[cols])
        odds = 1 / test[["AvgCH", "AvgCD", "AvgCA"]].to_numpy(dtype=float)
        probs["Market (closing odds)"] = odds / odds.sum(1, keepdims=True)
        for name, pr in probs.items():
            out.append(pd.DataFrame({"start_year": t, "model": name, "FTR": test.FTR.values, "crowd": test.crowd.values,
                                     "pH": pr[:, 0], "pD": pr[:, 1], "pA": pr[:, 2]}))
    preds = pd.concat(out, ignore_index=True)
    assert preds[["pH", "pD", "pA"]].notna().all().all(), "missing predictions (e.g. odds)"
    return preds


def evaluate(preds: pd.DataFrame) -> dict:
    overall = pd.DataFrame({m: metrics_for(g[["pH", "pD", "pA"]].to_numpy(), g.FTR) for m, g in preds.groupby("model", sort=False)}).T
    ps = [{"model": m, "season": season_label(y), "log_loss": metrics_for(g[["pH", "pD", "pA"]].to_numpy(), g.FTR)["log_loss"]}
          for (m, y), g in preds.groupby(["model", "start_year"], sort=False)]
    per_season = pd.DataFrame(ps).pivot(index="model", columns="season", values="log_loss").reindex(preds.model.unique())
    cal = []
    for name in ["Elo + form", "Market (closing odds)"]:
        g = preds[preds.model == name].copy()
        g["bin"] = pd.qcut(g.pH, 10, duplicates="drop")
        c = g.groupby("bin", observed=True).agg(predicted=("pH", "mean"), k=("FTR", lambda x: (x == "H").sum()), n=("FTR", "size"))
        lo, hi = wilson(c.k, c.n)
        cal.append(pd.DataFrame({"model": name, "predicted": c.predicted.values, "observed": (c.k / c.n).values,
                                 "ci_low": np.asarray(lo), "ci_high": np.asarray(hi), "n": c.n.values}))
    ef = preds[preds.model == "Elo + form"]
    season_cal = ef.groupby("start_year").agg(predicted_home_win=("pH", "mean"),
                                              actual_home_win=("FTR", lambda x: (x == "H").mean())).reset_index()
    return {"tab19": overall.reset_index(names="model"), "tab20": per_season.reset_index(),
            "calibration": pd.concat(cal, ignore_index=True), "season_calibration": season_cal}


def predict_upcoming(P: pd.DataFrame, fixtures: pd.DataFrame, n_rounds: int = 1) -> pd.DataFrame:
    """Predict the next unplayed round(s) of the current season.

    Trained on every played match from TRAIN_FROM, including the current season so far.
    Features come from each team's state after its latest played match.
    `fixtures` is openfootball's current-season fixture list (home/away canonical names).
    """
    played = P[P.FTR.notna()]
    model = make_model().fit(played[played.start_year >= TRAIN_FROM][FEATURES], played[played.start_year >= TRAIN_FROM].FTR)
    _, _, ratings, _ = elo_ratings(P.reset_index(drop=True))
    tl = team_long(played.reset_index(drop=True))
    form = tl.groupby("team")[FORM_COLS].apply(lambda d: d.tail(5).mean() if len(d) >= 3 else d.iloc[:0].mean())
    done = set(zip(played.loc[played.start_year == CURRENT_START_YEAR, "HomeTeam"],
                   played.loc[played.start_year == CURRENT_START_YEAR, "AwayTeam"]))
    todo = fixtures[(fixtures.start_year == CURRENT_START_YEAR) & (fixtures.score_format == "unplayed")
                    & fixtures.home.notna() & fixtures.away.notna()].copy()
    todo = todo[[(h, a) not in done for h, a in zip(todo.home, todo.away)]].sort_values("date")
    if todo.empty:
        return pd.DataFrame()
    rounds = list(dict.fromkeys(todo["round"]))[:n_rounds]
    todo = todo[todo["round"].isin(rounds)].copy()
    todo["elo_home"] = todo.home.map(ratings)
    todo["elo_away"] = todo.away.map(ratings)
    todo["elo_diff"] = todo.elo_home - todo.elo_away
    for c in FORM_COLS:
        todo[f"d_{c}"] = todo.home.map(form[c]) - todo.away.map(form[c])
    pr = _ordered_proba(model, todo[FEATURES])
    todo["pH"], todo["pD"], todo["pA"] = pr[:, 0], pr[:, 1], pr[:, 2]
    todo["as_of"] = played.date.max()
    return todo[["round", "date", "home", "away", "elo_home", "elo_away", "pH", "pD", "pA", "as_of"]].reset_index(drop=True)
