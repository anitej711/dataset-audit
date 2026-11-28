"""Per-club story data for the portfolio site (Milestone 4).

One JSON per club per league:  site/public/data/{league-slug}/{club-slug}.json
One JSON per league:           site/public/data/{league-slug}/league.json
One index:                     site/public/data/index.json

Every chapter compares the club with its league over the SAME seasons and
carries a status: "ok", "small_sample" (shown with a warning) or
"not_available" (with the reason). Sample-size thresholds are fixed below.

Publishing policy (DATA_SOURCES.md):
  * Football-Data numbers are published only as aggregates (club x season x venue,
    club x opponent). No Football-Data match rows.
  * Match-level lists (season race, biggest wins, runs, goal minutes) use
    openfootball (CC0) results, and only those that agree with Football-Data.
  * No referee names or referee-level data.
"""
import json
import re
import unicodedata
import zlib
from collections import Counter

import numpy as np
import pandas as pd

from . import clubs as CLUBS, config, model, multi
from .analyses import BEFORE, AFTER, league_tables
from .config import CURRENT_START_YEAR, season_label
from .site_data import FRESHNESS_LABEL, SOURCES, clean
from .stats import wilson

SCHEMA_VERSION = 1
MIN_OK = 60            # matches needed before a club-level rate is shown without a small-sample warning
MIN_OK_SPLIT = 30      # per venue / per group
MIN_SEASONS_TREND = 3
B = 1000               # bootstrap resamples per club statistic


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def status(n: int, need: int = MIN_OK) -> str:
    return "not_available" if n == 0 else ("small_sample" if n < need else "ok")


def unavailable(reason: str) -> dict:
    return {"status": "not_available", "reason": reason}


# ---------------------------------------------------------------- long table
def team_long(m: pd.DataFrame) -> pd.DataFrame:
    """One row per club per match (both venues)."""
    def side(home: bool):
        p, o = ("H", "A") if home else ("A", "H")
        g, ga = ("FTHG", "FTAG") if home else ("FTAG", "FTHG")
        hg, hga = ("HTHG", "HTAG") if home else ("HTAG", "HTHG")
        res = np.select([m.FTR == ("H" if home else "A"), m.FTR == "D"], ["W", "D"], "L")
        htres = np.select([m.HTR == ("H" if home else "A"), m.HTR == "D"], ["W", "D"], "L")
        return pd.DataFrame({
            "mid": m.index, "start_year": m.start_year, "date": m.date, "venue": "home" if home else "away",
            "team": m.HomeTeam if home else m.AwayTeam, "opp": m.AwayTeam if home else m.HomeTeam,
            "gf": m[g], "ga": m[ga], "pts": m.home_pts if home else m.away_pts, "res": res,
            "ht_gf": m[hg], "ht_ga": m[hga], "ht_res": np.where(m.HTR.isna(), None, htres),
            "sf": m[f"{p}S"], "sa": m[f"{o}S"], "sotf": m[f"{p}ST"], "sota": m[f"{o}ST"], "shots_valid": m.shots_valid,
            "cf": m[f"{p}C"], "ca": m[f"{o}C"], "ff": m[f"{p}F"], "fa": m[f"{o}F"],
            "yf": m[f"{p}Y"], "ya": m[f"{o}Y"], "rf": m[f"{p}R"], "ra": m[f"{o}R"],
            "crowd": m.crowd, "dec2020": m.dec2020, "cross_checked": m.cross_checked,
        })
    cols = ["HS", "AS", "HST", "AST", "HC", "AC", "HF", "AF", "HY", "AY", "HR", "AR", "HTHG", "HTAG", "HTR"]
    m = m.copy()
    for c in cols:
        if c not in m:
            m[c] = np.nan
    return pd.concat([side(True), side(False)], ignore_index=True)


def _boot_edge(h, a, rng, n=B):
    """95% CI for mean(h) - mean(a), each resampled independently."""
    h, a = np.asarray(h, float), np.asarray(a, float)
    if len(h) < 2 or len(a) < 2:
        return None
    d = h[rng.integers(0, len(h), (n, len(h)))].mean(1) - a[rng.integers(0, len(a), (n, len(a)))].mean(1)
    return [float(np.percentile(d, 2.5)), float(np.percentile(d, 97.5))]


def _boot_did(h1, a1, h0, a0, rng, n=B):
    """95% CI for (mean h1 - mean a1) - (mean h0 - mean a0)."""
    arrs = [np.asarray(x, float) for x in (h1, a1, h0, a0)]
    if min(len(x) for x in arrs) < 2:
        return None
    s = [x[rng.integers(0, len(x), (n, len(x)))].mean(1) for x in arrs]
    d = (s[0] - s[1]) - (s[2] - s[3])
    return [float(np.percentile(d, 2.5)), float(np.percentile(d, 97.5))]


def _rate(k, n):
    if n == 0:
        return {"rate": None, "ci": None, "k": 0, "n": 0}
    lo, hi = wilson(k, n)
    return {"rate": k / n, "ci": [float(lo), float(hi)], "k": int(k), "n": int(n)}


def _wdl(df):
    n = len(df)
    return {"n": n, **({k: float((df.res == v).mean()) for k, v in (("won", "W"), ("drew", "D"), ("lost", "L"))} if n else {})}


# ---------------------------------------------------------------- league context
class LeagueContext:
    """Everything computed once per league, shared by all its clubs."""

    def __init__(self, lg, r):
        self.lg, self.meta = lg, r["meta"]
        self.all = r["matches"].sort_values(["date", "source_line"]).reset_index(drop=True)
        # note: `complete` in prepare means "completed season"; played = has a result
        self.played = self.all[self.all.FTR.notna()].reset_index(drop=True)
        self.M = self.played[self.played.start_year < CURRENT_START_YEAR].copy()
        self.cur = self.played[self.played.start_year == CURRENT_START_YEAR].copy()
        self.TL = team_long(self.M)
        self.TLcur = team_long(self.cur)
        self.cov = {k: set(v) for k, v in self.meta["coverage"].items()}
        self.short = set(lg.known_short_seasons)
        self.tables = league_tables(self.M)
        self.tables_cur = league_tables(self.cur) if len(self.cur) else pd.DataFrame()
        self._elo()
        self._model()
        self._of_results(r["of"])
        self._upcoming()
        self._goal_minutes()
        self._names()

    # -- names: Football-Data name is the key; openfootball's most-used full name for display
    def _names(self):
        tm = self.meta["team_map"]
        ofc = Counter(self.of_all.home_raw) if not self.of_all.empty else Counter()
        self.of_names = {}
        for of_name, fd in tm.items():
            self.of_names.setdefault(fd, []).append((ofc.get(of_name, 0), of_name))
        self.of_names = {k: [n for _, n in sorted(v, reverse=True)] for k, v in self.of_names.items()}

    def _elo(self):
        P = self.played.sort_values(["date", "source_line"]).reset_index(drop=True)
        _, _, _, self.elo_end = model.elo_ratings(P)

    def _model(self):
        """Walk-forward Elo + form model (same design as the notebook) for 2019/20-2025/26."""
        P = model.build_features(self.played)
        self.P = P
        rows = []
        for t in model.TEST_YEARS:
            train = P[(P.start_year >= model.TRAIN_FROM) & (P.start_year < t)]
            test = P[P.start_year == t]
            assert t < CURRENT_START_YEAR, "the current season is never evaluated"
            if test.empty or train.start_year.nunique() < 3:
                continue
            assert train.start_year.max() < t
            cols = [c for c in model.FEATURES if train[c].notna().any()]
            mdl = model.make_model().fit(train[cols], train.FTR)
            pr = model._ordered_proba(mdl, test[cols])
            rows.append(pd.DataFrame({"start_year": t, "HomeTeam": test.HomeTeam.values, "AwayTeam": test.AwayTeam.values,
                                      "FTR": test.FTR.values, "pH": pr[:, 0], "pD": pr[:, 1], "pA": pr[:, 2]}))
        self.preds = pd.concat(rows, ignore_index=True) if rows else pd.DataFrame()
        self.upcoming = pd.DataFrame()

    def _of_results(self, of):
        """openfootball league results (CC0), keyed to Football-Data names, with agreement flag."""
        self.of_all = of if of is not None else pd.DataFrame()
        if self.of_all.empty:
            self.ofr = pd.DataFrame()
            return
        tm = self.meta["team_map"]
        o = self.of_all[~self.of_all.is_playoff].copy()
        o["HomeTeam"], o["AwayTeam"] = o.home_raw.map(tm), o.away_raw.map(tm)
        self.fixtures = o
        o = o[o.ft_home.notna() & o.HomeTeam.notna() & o.AwayTeam.notna()]
        # agreement with Football-Data (same season, teams and score; date may differ slightly)
        fd = self.played[["start_year", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "date"]]
        j = o.merge(fd, on=["start_year", "HomeTeam", "AwayTeam"], how="left", suffixes=("", "_fd"))
        if self.lg.fmt == "split":
            j = j[j.date_fd.isna() | (j.date_fd == j.date)]
        j["agree"] = ((j.FTHG == j.ft_home) & (j.FTAG == j.ft_away)).fillna(False).astype(bool)
        self.ofr = j[["start_year", "date", "HomeTeam", "AwayTeam", "ft_home", "ft_away", "agree"]].copy()
        self.ofr["ft_home"], self.ofr["ft_away"] = self.ofr.ft_home.astype(int), self.ofr.ft_away.astype(int)
        self.ofr = self.ofr.sort_values("date").reset_index(drop=True)

    def _upcoming(self):
        """Next fixtures of the current season (openfootball CC0 fixture list), Elo + form model."""
        self.upcoming = pd.DataFrame()
        if self.ofr.empty or self.cur.empty:
            return
        fx = self.fixtures.drop(columns=["home", "away"], errors="ignore").rename(columns={"HomeTeam": "home", "AwayTeam": "away"})
        fx = fx[(fx.start_year == CURRENT_START_YEAR) & (fx.date >= self.cur.date.max())].reset_index(drop=True)
        if fx.empty:
            return
        P = self.P.copy()
        cols = [c for c in model.FEATURES if P[c].notna().any()]
        if len(cols) < len(model.FEATURES):          # league without shot data: drop the empty form columns
            return
        try:
            self.upcoming = model.predict_upcoming(P, fx, n_rounds=3)
        except (KeyError, ValueError):
            self.upcoming = pd.DataFrame()

    def _goal_minutes(self):
        """Goal minutes 2025/26 from openfootball '-full' files, where they exist (CC0)."""
        self.goals = pd.DataFrame()
        p = multi.of_path(self.lg, 2025, full=True)
        if not p.exists():
            return
        from . import openfootball
        raw = p.read_bytes()
        data = json.loads(raw.decode("utf-8"))
        fd_season = self.played[self.played.start_year == 2025]
        # the '-full' files can spell clubs differently from the main files: map them by fixture matching too
        full, _ = openfootball.parse_season(raw, 2025, p.name)
        extra, _ = multi.derive_team_map(fd_season, full)
        tm = {**extra, **self.meta["team_map"]}
        fd = fd_season.set_index(["HomeTeam", "AwayTeam"])[["FTHG", "FTAG"]]
        rows, self.goal_match_check = [], {"matches": 0, "used": 0, "season_matches": int(len(fd_season))}
        for mt in data.get("matches", []):
            h, a = tm.get(mt.get("team1")), tm.get(mt.get("team2"))
            g1, g2 = mt.get("goals1") or [], mt.get("goals2") or []
            if not mt.get("score") or (h, a) not in fd.index:
                continue
            self.goal_match_check["matches"] += 1
            sc = fd.loc[(h, a)]
            if (len(g1), len(g2)) != (sc.FTHG, sc.FTAG):
                continue                      # listed goals must reproduce the Football-Data score
            self.goal_match_check["used"] += 1
            for team, opp, lst in ((h, a, g1), (a, h, g2)):
                for g in lst:
                    base, _, extra = str(g.get("minute", "")).partition("+")
                    rows.append({"team": team, "opp": opp, "minute": int(base), "added": int(extra) if extra else 0})
        self.goals = pd.DataFrame(rows)

    # -- league-level payload
    def league_payload(self, clubs):
        T = self.tables
        lp = self.M
        season_base = lp.groupby("start_year").agg(matches=("FTR", "size"), home_ppg=("home_pts", "mean"),
                                                   away_ppg=("away_pts", "mean"), pts_gap=("pts_gap", "mean"),
                                                   goals=("total_goals", "mean")).reset_index()
        season_base["season"] = season_base.start_year.map(season_label)
        elo = [{"season": season_label(y), "median": float(np.median(list(d.values()))), "max": float(max(d.values()))}
               for y, d in sorted(self.elo_end.items())]
        cloud = T[["season", "team", "PPG", "home_edge", "pos"]].rename(columns={"PPG": "ppg"})
        return {
            "schema_version": SCHEMA_VERSION,
            "league": {"code": self.lg.code, "slug": self.lg.slug, "name": self.lg.name, "country": self.lg.country,
                       "format": self.lg.fmt, "rules_2023": self.lg.rules_2023},
            "seasons": [season_label(y) for y in sorted(self.M.start_year.unique())],
            "current_season": season_label(CURRENT_START_YEAR) if len(self.cur) else None,
            "coverage": {k: [season_label(y) for y in sorted(v)] for k, v in self.cov.items()},
            "short_seasons": {season_label(k): v for k, v in self.lg.known_short_seasons.items()},
            "crowd_windows": [{"from": a, "to": b, "label": c, "note": d} for a, b, c, d in self.lg.windows],
            "season_baseline": season_base.drop(columns="start_year").to_dict("records"),
            "elo": elo,
            "team_seasons": cloud.to_dict("records"),
            "clubs": clubs,
        }


# ---------------------------------------------------------------- chapters
def hero(ctx, team, tl, tlc, rng):
    seasons = sorted(tl.start_year.unique())
    h, a = tl[tl.venue == "home"].pts, tl[tl.venue == "away"].pts
    T = ctx.tables[ctx.tables.team == team]
    best = T.sort_values(["PPG", "Pts"], ascending=False).iloc[0] if len(T) else None
    lg_edge = ctx.M[ctx.M.start_year.isin(seasons)].pts_gap.mean()
    # rank of the club's home edge among clubs with >= 5 completed seasons in this league
    per_club = ctx.TL.groupby("team").agg(n_seasons=("start_year", "nunique"))
    eligible = per_club[per_club.n_seasons >= 5].index
    edges = {t: d[d.venue == "home"].pts.mean() - d[d.venue == "away"].pts.mean()
             for t, d in ctx.TL[ctx.TL.team.isin(eligible)].groupby("team")}
    ranked = sorted(edges, key=edges.get, reverse=True)
    return {
        "seasons": [season_label(y) for y in seasons],
        "n_seasons": len(seasons), "matches": int(len(tl)),
        "in_current_season": bool(len(tlc)),
        "record": {"W": int((tl.res == "W").sum()), "D": int((tl.res == "D").sum()), "L": int((tl.res == "L").sum())},
        "home_ppg": float(h.mean()) if len(h) else None, "away_ppg": float(a.mean()) if len(a) else None,
        "home_edge": float(h.mean() - a.mean()) if len(h) and len(a) else None,
        "home_edge_ci": _boot_edge(h, a, rng),
        "league_home_edge": float(lg_edge) if len(seasons) else None,
        "home_edge_rank": (ranked.index(team) + 1) if team in ranked else None,
        "home_edge_rank_of": len(ranked),
        "first_places": int((T.pos == 1).sum()),
        "first_places_note": "Finished top of the on-pitch table (no points deductions; revoked or awarded titles are not reflected).",
        "best_season": None if best is None else {"season": best.season, "pts": int(best.Pts), "ppg": float(best.PPG),
                                                  "pos": int(best.pos), "P": int(best.P)},
        "status": status(len(tl)),
    }


def ch1_home_advantage(ctx, team, tl, rng):
    if tl.empty:
        return unavailable("No completed seasons in this league.")
    s = tl.groupby(["start_year", "venue"]).pts.mean().unstack()
    base = ctx.M.groupby("start_year").agg(lh=("home_pts", "mean"), la=("away_pts", "mean"))
    rows = []
    for y in s.index:
        n_h = int(((tl.start_year == y) & (tl.venue == "home")).sum())
        rows.append({"season": season_label(y), "home_ppg": s.loc[y].get("home"), "away_ppg": s.loc[y].get("away"),
                     "edge": s.loc[y].get("home") - s.loc[y].get("away"), "n_home": n_h,
                     "league_edge": base.loc[y, "lh"] - base.loc[y, "la"], "short_season": int(y) in ctx.short})
    h, a = tl[tl.venue == "home"], tl[tl.venue == "away"]
    goal_edge = (h.gf - h.ga).mean() - (a.gf - a.ga).mean()
    ys = ctx.M.start_year.isin(tl.start_year.unique())
    lg_goal_edge = ctx.M[ys].goal_gap.mean()
    return {"status": status(len(tl)) if tl.start_year.nunique() >= MIN_SEASONS_TREND else "small_sample",
            "by_season": rows,
            "overall": {"home_ppg": float(h.pts.mean()), "away_ppg": float(a.pts.mean()),
                        "edge": float(h.pts.mean() - a.pts.mean()), "edge_ci": _boot_edge(h.pts, a.pts, rng),
                        "goal_edge": float(goal_edge), "league_edge": float(ctx.M[ys].pts_gap.mean()),
                        "league_goal_edge": float(lg_goal_edge),
                        "home": {k: float((h.res == v).mean()) for k, v in (("W", "W"), ("D", "D"), ("L", "L"))},
                        "away": {k: float((a.res == v).mean()) for k, v in (("W", "W"), ("D", "D"), ("L", "L"))}}}


def ch2_crowds(ctx, team, tl, rng):
    W = tl[tl.start_year.between(2017, 2022) & (tl.crowd != "limited")]
    closed, crowds = W[W.crowd == "closed"], W[W.crowd == "crowds"]
    if closed.empty:
        return unavailable("The club did not play in this league while matches were behind closed doors.")
    if crowds.empty:
        return unavailable("No matches with crowds in 2017/18–2022/23 to compare against.")
    def edge(d):
        return d[d.venue == "home"].pts.mean() - d[d.venue == "away"].pts.mean()
    L = ctx.M[ctx.M.start_year.between(2017, 2022) & (ctx.M.crowd != "limited")]
    Lc, Lo = L[L.crowd == "closed"], L[L.crowd == "crowds"]
    ch, ca = closed[closed.venue == "home"].pts, closed[closed.venue == "away"].pts
    oh, oa = crowds[crowds.venue == "home"].pts, crowds[crowds.venue == "away"].pts
    out = {"status": status(min(len(ch), len(ca)), MIN_OK_SPLIT),
           "club": {"closed": {"edge": float(edge(closed)), "n_home": int(len(ch)), "n_away": int(len(ca)),
                               "home_ppg": float(ch.mean()), "away_ppg": float(ca.mean())},
                    "crowds": {"edge": float(edge(crowds)), "n_home": int(len(oh)), "n_away": int(len(oa)),
                               "home_ppg": float(oh.mean()), "away_ppg": float(oa.mean())},
                    "change": float(edge(closed) - edge(crowds)), "change_ci": _boot_did(ch, ca, oh, oa, rng)},
           "league": {"closed_edge": float(Lc.pts_gap.mean()), "crowds_edge": float(Lo.pts_gap.mean()),
                      "change": float(Lc.pts_gap.mean() - Lo.pts_gap.mean()),
                      "n_closed": int(len(Lc)), "n_crowds": int(len(Lo))},
           "closed_seasons": sorted({season_label(y) for y in closed.start_year}),
           "baseline_seasons": sorted({season_label(y) for y in crowds.start_year})}
    cards_ok = [y for y in W.start_year.unique() if y in ctx.cov["cards"]]
    if cards_ok:
        Wc = W[W.start_year.isin(cards_ok)]
        def yel(d, v):
            x = d[d.venue == v].yf
            return float(x.mean()) if len(x) else None
        out["cards"] = {g: {"home_yellows": yel(d, "home"), "away_yellows": yel(d, "away")}
                        for g, d in (("closed", Wc[Wc.crowd == "closed"]), ("crowds", Wc[Wc.crowd == "crowds"]))}
    if ctx.lg.country == "England":
        out["note"] = "Dec 2020 matches with up to 2,000 fans are counted as closed (as in the notebook)."
    return out


def ch3_cards(ctx, team, tl, rng):
    C = tl[tl.start_year.isin(ctx.cov["cards"])]
    if C.empty:
        return unavailable("Card data is not available for the seasons this club played in this league.")
    L = ctx.TL[ctx.TL.start_year.isin(C.start_year.unique())]
    def side(d):
        h, a = d[d.venue == "home"], d[d.venue == "away"]
        res = {"home_yellows": float(h.yf.mean()), "away_yellows": float(a.yf.mean()),
               "home_opp_yellows": float(h.ya.mean()), "away_opp_yellows": float(a.ya.mean()),
               "home_reds": float(h.rf.mean()), "away_reds": float(a.rf.mean())}
        fouls_ok = d.start_year.isin(ctx.cov["fouls"])
        hf, af = h[fouls_ok.loc[h.index]], a[fouls_ok.loc[a.index]]
        if len(hf) and len(af) and hf.ff.sum() > 0 and af.ff.sum() > 0:
            res.update({"home_yellow_per_foul": float(hf.yf.sum() / hf.ff.sum()), "away_yellow_per_foul": float(af.yf.sum() / af.ff.sum()),
                        "home_fouls": float(hf.ff.mean()), "away_fouls": float(af.ff.mean())})
        return res
    by = C.groupby(["start_year", "venue"]).yf.mean().unstack()
    rows = [{"season": season_label(y), "home_yellows": by.loc[y].get("home"), "away_yellows": by.loc[y].get("away")} for y in by.index]
    h, a = C[C.venue == "home"].yf, C[C.venue == "away"].yf
    return {"status": status(min(len(h), len(a)), MIN_OK_SPLIT), "seasons": sorted({season_label(y) for y in C.start_year}),
            "club": side(C), "league": side(L), "by_season": rows,
            "away_minus_home_yellows": float(a.mean() - h.mean()), "away_minus_home_ci": _boot_edge(a, h, rng)}


def ch4_rules(ctx, team, tl, rng):
    if not ctx.lg.rules_2023:
        return unavailable("The 2023/24 stoppage-time directive was an English football change; this chapter covers English leagues only.")
    b, a = tl[tl.start_year.isin(BEFORE)], tl[tl.start_year.isin(AFTER)]
    if b.empty or a.empty:
        return unavailable("The club needs seasons in this league both before (2017/18–2018/19, 2021/22–2022/23) and after (2023/24–2025/26) the change.")
    def summ(d):
        tot = d.gf + d.ga
        h2 = tot - (d.ht_gf + d.ht_ga)
        return {"matches": int(len(d)), "goals_per_match": float(tot.mean()), "second_half_share": float(h2.sum() / tot.sum()) if tot.sum() else None,
                "yellows_per_match": float((d.yf + d.ya).mean()), "seasons": sorted({season_label(y) for y in d.start_year})}
    LB, LA = ctx.M[ctx.M.start_year.isin(BEFORE)], ctx.M[ctx.M.start_year.isin(AFTER)]
    def lsumm(d):
        h2 = d.total_goals - (d.HTHG + d.HTAG)
        return {"matches": int(len(d)), "goals_per_match": float(d.total_goals.mean()),
                "second_half_share": float(h2.sum() / d.total_goals.sum()), "yellows_per_match": float((d.HY + d.AY).mean())}
    cb, ca = summ(b), summ(a)
    tb, ta = (b.gf + b.ga).values, (a.gf + a.ga).values
    rr = [ta[rng.integers(0, len(ta), len(ta))].mean() / tb[rng.integers(0, len(tb), len(tb))].mean() for _ in range(B)]
    return {"status": status(min(len(b), len(a)), MIN_OK_SPLIT), "club": {"before": cb, "after": ca,
            "goals_ratio": ca["goals_per_match"] / cb["goals_per_match"], "goals_ratio_ci": [float(np.percentile(rr, 2.5)), float(np.percentile(rr, 97.5))]},
            "league": {"before": lsumm(LB), "after": lsumm(LA), "goals_ratio": float(LA.total_goals.mean() / LB.total_goals.mean())}}


def ch5_goals(ctx, team, tl, rng):
    if tl.empty:
        return unavailable("No completed seasons in this league.")
    L = ctx.TL[ctx.TL.start_year.isin(tl.start_year.unique())]
    def dist(x):
        x = x.astype(int)
        return [float((x == k).mean()) for k in range(6)] + [float((x >= 6).mean())]
    out = {"status": status(len(tl)), "labels": ["0", "1", "2", "3", "4", "5", "6+"]}
    for v in ("home", "away"):
        c, l = tl[tl.venue == v], L[L.venue == v]
        out[v] = {"scored": dist(c.gf), "conceded": dist(c.ga), "league_scored": dist(l.gf), "league_conceded": dist(l.ga),
                  "mean_scored": float(c.gf.mean()), "mean_conceded": float(c.ga.mean()),
                  "league_mean_scored": float(l.gf.mean()), "league_mean_conceded": float(l.ga.mean()),
                  "clean_sheets": float((c.ga == 0).mean()), "failed_to_score": float((c.gf == 0).mean()), "n": int(len(c))}
    return out


def ch6_ht_ft(ctx, team, tl, rng):
    H = tl[tl.start_year.isin(ctx.cov["half_time"]) & tl.ht_res.notna()]
    if H.empty:
        return unavailable("Half-time scores are not available for these seasons.")
    L = ctx.TL[ctx.TL.start_year.isin(H.start_year.unique()) & ctx.TL.ht_res.notna()]
    out = {"status": status(int((H.ht_res == "L").sum()), MIN_OK_SPLIT), "seasons": sorted({season_label(y) for y in H.start_year})}
    for v in ("home", "away"):
        c, l = H[H.venue == v], L[L.venue == v]
        tr, ltr = c[c.ht_res == "L"], l[l.ht_res == "L"]
        ld, lld = c[c.ht_res == "W"], l[l.ht_res == "W"]
        out[v] = {"trailing_avoided_defeat": _rate(int((tr.res != "L").sum()), len(tr)),
                  "trailing_won": _rate(int((tr.res == "W").sum()), len(tr)),
                  "leading_won": _rate(int((ld.res == "W").sum()), len(ld)),
                  "league_trailing_avoided_defeat": _rate(int((ltr.res != "L").sum()), len(ltr)),
                  "league_trailing_won": _rate(int((ltr.res == "W").sum()), len(ltr)),
                  "league_leading_won": _rate(int((lld.res == "W").sum()), len(lld))}
    order = ["W", "D", "L"]
    ct = pd.crosstab(H.ht_res, H.res).reindex(index=order, columns=order).fillna(0).astype(int)
    out["matrix"] = {"rows_half_time": order, "cols_full_time": order, "counts": ct.values.tolist()}
    return out


def ch7_shots(ctx, team, tl, rng):
    S = tl[tl.start_year.isin(ctx.cov["shots"]) & tl.shots_valid.astype(bool)]
    if S.empty:
        return unavailable("Shot data is not available for the seasons this club played in this league.")
    L = ctx.TL[ctx.TL.start_year.isin(S.start_year.unique()) & ctx.TL.shots_valid.astype(bool)]
    def summ(d):
        return {"shot_share": float(d.sf.sum() / (d.sf.sum() + d.sa.sum())), "sot_share": float(d.sotf.sum() / (d.sotf.sum() + d.sota.sum())),
                "goals_per_sot": float(d.gf.sum() / d.sotf.sum()) if d.sotf.sum() else None,
                "opp_goals_per_sot": float(d.ga.sum() / d.sota.sum()) if d.sota.sum() else None,
                "shots_per_match": float(d.sf.mean()), "sot_per_match": float(d.sotf.mean()), "n": int(len(d))}
    out = {"status": status(len(S)), "seasons": sorted({season_label(y) for y in S.start_year})}
    for v in ("home", "away"):
        out[v] = {"club": summ(S[S.venue == v]), "league": summ(L[L.venue == v])}
    g = S.groupby(["start_year", "venue"]).agg(sf=("sf", "sum"), sa=("sa", "sum")).reset_index()
    g["share"] = g.sf / (g.sf + g.sa)
    piv = g.pivot(index="start_year", columns="venue", values="share")
    out["by_season"] = [{"season": season_label(y), "home_shot_share": piv.loc[y].get("home"), "away_shot_share": piv.loc[y].get("away")} for y in piv.index]
    return out


def ch8_corners(ctx, team, tl, rng):
    C = tl[tl.start_year.isin(ctx.cov["corners"])]
    if C.empty:
        return unavailable("Corner data is not available for the seasons this club played in this league.")
    S = tl[tl.start_year.isin(ctx.cov["shots"]) & tl.shots_valid.astype(bool)]
    L = ctx.TL[ctx.TL.start_year.isin(C.start_year.unique())]
    LS = ctx.TL[ctx.TL.start_year.isin(S.start_year.unique()) & ctx.TL.shots_valid.astype(bool)]
    out = {"status": status(int((C.cf > C.ca).sum()), MIN_OK_SPLIT),
           "won_corners": _wdl(C[C.cf > C.ca]), "lost_corners": _wdl(C[C.cf < C.ca]),
           "league_won_corners": _wdl(L[L.cf > L.ca]),
           "corners_per_match": float(C.cf.mean()), "league_corners_per_match": float(L.cf.mean())}
    if len(S):
        out.update({"won_sot": _wdl(S[S.sotf > S.sota]), "lost_sot": _wdl(S[S.sotf < S.sota]),
                    "league_won_sot": _wdl(LS[LS.sotf > LS.sota])})
    return out


def ch9_table(ctx, team, tl, rng):
    T = ctx.tables[ctx.tables.team == team]
    if T.empty:
        return unavailable("No completed seasons in this league.")
    size = ctx.tables.groupby("start_year").team.nunique()
    champ = ctx.tables[ctx.tables.pos == 1].set_index("start_year")
    rows = [{"season": r.season, "pos": int(r.pos), "teams": int(size[r.start_year]), "P": int(r.P), "W": int(r.W), "D": int(r.D),
             "L": int(r.L), "GF": int(r.GF), "GA": int(r.GA), "Pts": int(r.Pts), "ppg": float(r.PPG),
             "home_ppg": float(r.home_ppg), "away_ppg": float(r.away_ppg), "home_edge": float(r.home_edge),
             "champion": champ.loc[r.start_year, "team"], "champion_pts": int(champ.loc[r.start_year, "Pts"]),
             "short_season": int(r.start_year) in ctx.short} for r in T.itertuples()]
    out = {"status": status(len(T), MIN_SEASONS_TREND), "by_season": rows,
           "note": "On-pitch points: administrative points deductions are not applied."}
    if len(ctx.tables_cur) and team in set(ctx.tables_cur.team):
        r = ctx.tables_cur[ctx.tables_cur.team == team].iloc[0]
        out["current"] = {"season": r.season, "pos": int(r.pos), "P": int(r.P), "Pts": int(r.Pts), "ppg": float(r.PPG),
                          "teams": int(ctx.tables_cur.team.nunique())}
    return out


def ch10_model(ctx, team, tl, rng):
    if ctx.preds.empty:
        return unavailable("Not enough history in this league to train the model.")
    p = ctx.preds
    hm, aw = p[p.HomeTeam == team], p[p.AwayTeam == team]
    if hm.empty and aw.empty:
        return unavailable("The club did not play in this league in the test seasons (2019/20–2025/26).")
    pts = {"H": 3, "D": 1, "A": 0}
    rows = []
    for y in sorted(set(hm.start_year) | set(aw.start_year)):
        h, a = hm[hm.start_year == y], aw[aw.start_year == y]
        exp_h, exp_a = (3 * h.pH + h.pD).sum(), (3 * a.pA + a.pD).sum()
        act_h, act_a = h.FTR.map(pts).sum(), a.FTR.map({"A": 3, "D": 1, "H": 0}).sum()
        rows.append({"season": season_label(y), "matches": int(len(h) + len(a)),
                     "expected_home": float(exp_h), "actual_home": int(act_h), "expected_away": float(exp_a), "actual_away": int(act_a)})
    df = pd.DataFrame(rows)
    out = {"status": status(int(df.matches.sum())), "model": "Elo + recent form (logistic regression), trained only on earlier seasons",
           "by_season": rows,
           "total": {"expected": float(df.expected_home.sum() + df.expected_away.sum()), "actual": int(df.actual_home.sum() + df.actual_away.sum()),
                     "expected_home": float(df.expected_home.sum()), "actual_home": int(df.actual_home.sum()),
                     "expected_away": float(df.expected_away.sum()), "actual_away": int(df.actual_away.sum())}}
    up = ctx.upcoming
    if len(up):
        u = up[(up.home == team) | (up.away == team)].head(3)
        out["next"] = u[["date", "home", "away", "pH", "pD", "pA"]].to_dict("records")
        out["next_as_of"] = up.as_of.iloc[0]
    return out


# ---------------------------------------------------------------- extras
def e1_elo(ctx, team):
    rows = [{"season": season_label(y), "elo": float(d[team])} for y, d in sorted(ctx.elo_end.items()) if team in d]
    if not rows:
        return unavailable("No rating history.")
    return {"status": status(len(rows), MIN_SEASONS_TREND), "by_season": rows,
            "note": "End-of-season Elo within this league (K=20, home bonus 60, 80% carried over; promoted clubs start at the level of the previous season's bottom three)."}


def e2_head_to_head(ctx, team, tl):
    if tl.empty:
        return unavailable("No completed seasons in this league.")
    g = tl.groupby("opp")
    rows = []
    for opp, d in g:
        h, a = d[d.venue == "home"], d[d.venue == "away"]
        rows.append({"opp": opp, "P": int(len(d)), "W": int((d.res == "W").sum()), "D": int((d.res == "D").sum()), "L": int((d.res == "L").sum()),
                     "GF": int(d.gf.sum()), "GA": int(d.ga.sum()), "ppg": float(d.pts.mean()),
                     "home_ppg": float(h.pts.mean()) if len(h) else None, "away_ppg": float(a.pts.mean()) if len(a) else None,
                     "last_season": season_label(int(d.start_year.max()))})
    rows.sort(key=lambda r: (-r["P"], r["opp"]))
    return {"status": "ok", "opponents": rows}


GOAL_BINS = [(1, 15, "1–15"), (16, 30, "16–30"), (31, 45, "31–45"), (45, 45, "45+"), (46, 60, "46–60"), (61, 75, "61–75"), (76, 90, "76–90"), (90, 90, "90+")]


def _bin(g):
    out = []
    for lo, hi, lab in GOAL_BINS:
        stop = lab.endswith("+")
        sel = (g.added > 0) & (g.minute == lo) if stop else (g.added == 0) & g.minute.between(lo, hi)
        out.append(int(sel.sum()))
    return out


def e3_goal_minutes(ctx, team):
    if ctx.goals.empty:
        return unavailable("Goal minutes come from openfootball and are only published for the Premier League and Bundesliga 2025/26.")
    g = ctx.goals
    s, c = g[g.team == team], g[g.opp == team]
    if s.empty and c.empty:
        return unavailable("The club did not play in this league in 2025/26.")
    n_teams = g.team.nunique()
    league = _bin(g)
    return {"status": "ok", "season": "2025/26", "bins": [b[2] for b in GOAL_BINS], "scored": _bin(s), "conceded": _bin(c),
            "league_avg_per_team": [x / n_teams for x in league],
            "check": ctx.goal_match_check, "partial": ctx.goal_match_check["used"] < ctx.goal_match_check["season_matches"],
            "source": "openfootball (CC0); matches whose listed goals do not reproduce the Football-Data score are left out"}


def _club_of(ctx, team):
    if ctx.ofr.empty:
        return pd.DataFrame()
    r = ctx.ofr
    d = r[(r.HomeTeam == team) | (r.AwayTeam == team)].copy()
    home = d.HomeTeam == team
    d["opp"] = np.where(home, d.AwayTeam, d.HomeTeam)
    d["venue"] = np.where(home, "home", "away")
    d["gf"], d["ga"] = np.where(home, d.ft_home, d.ft_away), np.where(home, d.ft_away, d.ft_home)
    d["res"] = np.select([d.gf > d.ga, d.gf == d.ga], ["W", "D"], "L")
    d["pts"] = d.res.map({"W": 3, "D": 1, "L": 0})
    return d.sort_values("date")


def e4_season_race(ctx, team):
    d = _club_of(ctx, team)
    if d.empty:
        return unavailable("Match-by-match results come from openfootball, which covers this league from 2010/11 (or later).")
    seasons, skipped = [], []
    fd_counts = pd.concat([ctx.TL, ctx.TLcur]).query("team == @team").groupby("start_year").size()
    for y, s in d.groupby("start_year"):
        n_fd = int(fd_counts.get(y, 0))
        ok = s[s.agree]
        if y < CURRENT_START_YEAR and (len(ok) != n_fd or (~s.agree).any()):
            skipped.append({"season": season_label(y), "reason": f"{int((~s.agree).sum())} result(s) disagree between sources or are missing"})
            continue
        if y == CURRENT_START_YEAR:
            bad = s[~s.agree]
            ok = ok[ok.date < bad.date.min()] if len(bad) else ok
        if ok.empty:
            continue
        cum = ok.pts.cumsum().tolist()
        seasons.append({"season": season_label(y), "current": bool(y == CURRENT_START_YEAR),
                        "points": [int(x) for x in cum],
                        "match_fields": ["date", "opp", "venue", "gf", "ga"],
                        "matches": [[dt.strftime("%Y-%m-%d"), o, "H" if v == "home" else "A", int(gf), int(ga)]
                                    for dt, o, v, gf, ga in zip(ok.date, ok.opp, ok.venue, ok.gf, ok.ga)]})
    # champion's line for each season shown (only if all the champion's results agree)
    champs = ctx.tables[ctx.tables.pos == 1].set_index("season").team.to_dict()
    for s in seasons:
        ch = champs.get(s["season"])
        if ch and ch != team and not s["current"]:
            cd = _club_of(ctx, ch)
            cd = cd[cd.start_year == int(s["season"][:4])]
            if len(cd) and cd.agree.all():
                s["champion"] = {"team": ch, "points": [int(x) for x in cd.pts.cumsum()]}
    if not seasons:
        return {"status": "not_available", "reason": "No season where every result agrees between the two sources.", "skipped": skipped}
    return {"status": "ok", "seasons": seasons, "skipped": skipped, "source": "openfootball (CC0), results that agree with Football-Data"}


def e5_records(ctx, team):
    d = _club_of(ctx, team)
    if d.empty:
        return unavailable("Match-by-match results come from openfootball, which covers this league from 2010/11 (or later).")
    ok = d[d.agree]
    def rec(df, key, asc=False):
        if df.empty:
            return None
        r = df.assign(margin=df.gf - df.ga, total=df.gf + df.ga).sort_values(key, ascending=asc).iloc[0]
        return {"season": season_label(int(r.start_year)), "date": r.date.strftime("%Y-%m-%d"), "opp": r.opp, "venue": r.venue,
                "gf": int(r.gf), "ga": int(r.ga)}
    def runs(cond):
        best, cur, start, best_span = 0, 0, None, None
        for row in d.itertuples():
            if not row.agree:                  # an unverified result ends any run
                cur, start = 0, None
                continue
            if cond(row):
                cur += 1
                start = start or row.date
                if cur > best:
                    best, best_span = cur, (start, row.date)
            else:
                cur, start = 0, None
        return {"length": best, "from": best_span[0].strftime("%Y-%m-%d") if best_span else None,
                "to": best_span[1].strftime("%Y-%m-%d") if best_span else None}
    W, L = ok[ok.res == "W"], ok[ok.res == "L"]
    hw = W[W.venue == "home"].assign(margin=lambda x: x.gf - x.ga, gfs=lambda x: x.gf).sort_values(["margin", "gfs"], ascending=False)
    aw = W[W.venue == "away"].assign(margin=lambda x: x.gf - x.ga, gfs=lambda x: x.gf).sort_values(["margin", "gfs"], ascending=False)
    lw = L.assign(margin=lambda x: x.ga - x.gf, gas=lambda x: x.ga).sort_values(["margin", "gas"], ascending=False)
    pick = lambda df: rec(df.head(1), "margin") if len(df) else None
    return {"status": "ok", "from_season": season_label(int(d.start_year.min())),
            "biggest_home_win": pick(hw), "biggest_away_win": pick(aw), "heaviest_defeat": pick(lw),
            "highest_scoring": rec(ok, "total"),
            "longest_unbeaten": runs(lambda r: r.res != "L"), "longest_winning": runs(lambda r: r.res == "W"),
            "longest_winless": runs(lambda r: r.res != "W"),
            "longest_home_unbeaten": runs_venue(d, "home"),
            "excluded_results": int((~d.agree).sum()),
            "source": "openfootball (CC0), results that agree with Football-Data; an unverified result ends a run"}


def runs_venue(d, venue):
    v = d[d.venue == venue]
    best, cur, start, span = 0, 0, None, None
    for row in v.itertuples():
        if not row.agree:
            cur, start = 0, None
            continue
        if row.res != "L":
            cur += 1
            start = start or row.date
            if cur > best:
                best, span = cur, (start, row.date)
        else:
            cur, start = 0, None
    return {"length": best, "from": span[0].strftime("%Y-%m-%d") if span else None, "to": span[1].strftime("%Y-%m-%d") if span else None}


# ---------------------------------------------------------------- assemble
CHAPTERS = [("ch1", ch1_home_advantage), ("ch2", ch2_crowds), ("ch3", ch3_cards), ("ch4", ch4_rules), ("ch5", ch5_goals),
            ("ch6", ch6_ht_ft), ("ch7", ch7_shots), ("ch8", ch8_corners), ("ch9", ch9_table), ("ch10", ch10_model)]


def club_payload(ctx, team, slug, generated):
    rng = np.random.default_rng(zlib.crc32(f"{ctx.lg.code}:{team}".encode()))
    tl = ctx.TL[ctx.TL.team == team]
    tlc = ctx.TLcur[ctx.TLcur.team == team]
    out = {"schema_version": SCHEMA_VERSION, "generated": generated, "freshness": FRESHNESS_LABEL,
           "club": {"fd_name": team, "slug": slug, **CLUBS.info(team), "openfootball_names": ctx.of_names.get(team, [])},
           "league": {"code": ctx.lg.code, "slug": ctx.lg.slug, "name": ctx.lg.name},
           "hero": hero(ctx, team, tl, tlc, rng)}
    for key, fn in CHAPTERS:
        out[key] = fn(ctx, team, tl, rng)
    out["e1"] = e1_elo(ctx, team)
    out["e2"] = e2_head_to_head(ctx, team, tl)
    out["e3"] = e3_goal_minutes(ctx, team)
    out["e4"] = e4_season_race(ctx, team)
    out["e5"] = e5_records(ctx, team)
    out["sources"] = SOURCES
    return clean(out)


def club_slugs(teams):
    """Stable, unique slugs from Football-Data names."""
    out, seen = {}, set()
    for t in sorted(teams):
        s = slugify(CLUBS.info(t)["name"])
        while s in seen:
            s += "-2"
        seen.add(s)
        out[t] = s
    return out


def build_all(out_dir, leagues=None, results=None, generated=None):
    """Compute and write every league and club file. Returns the index dict."""
    from datetime import datetime, timezone
    generated = generated or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    results = results or multi.run(leagues, download_first=False)
    index = {"schema_version": SCHEMA_VERSION, "generated": generated, "freshness": FRESHNESS_LABEL, "leagues": []}
    for code, r in results.items():
        ctx = LeagueContext(r["league"], r)
        teams = sorted(set(ctx.TL.team) | set(ctx.TLcur.team))
        slugs = club_slugs(teams)
        ldir = out_dir / ctx.lg.slug
        ldir.mkdir(parents=True, exist_ok=True)
        clubs = []
        for t in teams:
            payload = club_payload(ctx, t, slugs[t], generated)
            problems = validate_club(payload)
            assert not problems, f"{code} {t}: {problems}"
            (ldir / f"{slugs[t]}.json").write_text(json.dumps(payload, separators=(",", ":"), allow_nan=False), encoding="utf-8")
            h = payload["hero"]
            c = payload["club"]
            clubs.append({"fd_name": t, "slug": slugs[t], "name": c["name"], "primary": c["primary"], "secondary": c["secondary"],
                          "monogram": c["monogram"],
                          "n_seasons": h["n_seasons"], "seasons": [h["seasons"][0], h["seasons"][-1]] if h["seasons"] else [],
                          "in_current_season": h["in_current_season"], "first_places": h["first_places"]})
        lp = clean(ctx.league_payload(clubs))
        (ldir / "league.json").write_text(json.dumps(lp, separators=(",", ":"), allow_nan=False), encoding="utf-8")
        index["leagues"].append({"code": code, "slug": ctx.lg.slug, "name": ctx.lg.name, "country": ctx.lg.country,
                                 "clubs": len(clubs), "current_clubs": sum(c["in_current_season"] for c in clubs)})
    (out_dir / "index.json").write_text(json.dumps(clean(index), indent=1), encoding="utf-8")
    return index


FORBIDDEN_KEYS = {"Referee", "referee", "referee_id", "B365H", "AvgCH", "source_line", "date_raw"}


def validate_club(p: dict) -> list:
    """Publishing checks on one club file (run before it is written)."""
    problems = []
    def walk(o, path=""):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in FORBIDDEN_KEYS:
                    problems.append(f"forbidden key {path}/{k}")
                walk(v, f"{path}/{k}")
        elif isinstance(o, list):
            for i, v in enumerate(o):
                walk(v, f"{path}[{i}]")
        elif isinstance(o, float) and not np.isfinite(o):
            problems.append(f"non-finite number at {path}")
    walk(p)
    for key in [k for k, _ in CHAPTERS] + ["e1", "e2", "e3", "e4", "e5"]:
        st = p.get(key, {}).get("status")
        if st not in ("ok", "small_sample", "not_available"):
            problems.append(f"{key}: bad status {st}")
        if st == "not_available" and not p[key].get("reason"):
            problems.append(f"{key}: not_available without a reason")
    # match-level lists must come from agreed openfootball results only
    for s in p.get("e4", {}).get("seasons", []):
        if len(s["points"]) != len(s["matches"]):
            problems.append(f"e4 {s['season']}: points/matches length mismatch")
    return problems
