"""Analyses A1-A9: the college notebook's logic as plain functions (no plotting).

Every function takes the *completed-season* match table `M`
(prepare.completed(...)) and, where it bootstraps, an explicit
np.random.Generator. Each returns {"tables": {...}, "summary": {...}}.
Table names match the notebook's exported CSVs (tab03 ... tab18), so the
parity tests can compare them directly.
"""
import numpy as np
import pandas as pd
import statsmodels.api as sm
import statsmodels.formula.api as smf
from scipy import stats
from scipy.stats import poisson
from statsmodels.stats.multitest import multipletests

from .config import season_label
from .stats import boot_diff_ci, boot_mean_ci, wilson


def _result_shares(x):
    return pd.Series({"home_win": (x == "H").mean(), "draw": (x == "D").mean(), "away_win": (x == "A").mean()})


# ----------------------------------------------------------------- A1
def a1_home_advantage(M: pd.DataFrame, rng: np.random.Generator, B: int = 2000) -> dict:
    g = M.groupby("start_year")
    t = pd.concat([g.size().rename("matches"), g.FTR.apply(_result_shares).unstack(),
                   g.pts_gap.mean(), g.goal_gap.mean()], axis=1)
    ci = g.pts_gap.apply(lambda x: boot_mean_ci(x.values, rng, B))
    t["pts_gap_lo"], t["pts_gap_hi"] = [c[0] for c in ci], [c[1] for c in ci]
    t = t.reset_index().assign(season=lambda d: d.start_year.map(season_label))

    D = M.assign(decade_t=(M.start_year - 2009) / 10)
    trend = smf.ols("pts_gap ~ decade_t", data=D[D.crowd == "crowds"]).fit(cov_type="HC3")
    lo, hi = trend.conf_int().loc["decade_t"]
    summary = {"home_win": (M.FTR == "H").mean(), "draw": (M.FTR == "D").mean(), "away_win": (M.FTR == "A").mean(),
               "home_ppg": M.home_pts.mean(), "away_ppg": M.away_pts.mean(),
               "pts_gap": M.pts_gap.mean(), "trend_per_decade": trend.params["decade_t"],
               "trend_ci": (lo, hi), "matches": len(M)}
    return {"tables": {"tab03": t}, "summary": summary}


# ----------------------------------------------------------------- A2
A2_METRICS = {"pts_gap": "Points", "goal_gap": "Goals", "shot_gap": "Shots", "sot_gap": "Shots on target",
              "corner_gap": "Corners", "foul_gap": "Fouls committed", "yellow_gap": "Yellow cards", "red_gap": "Red cards"}


def a2_frame(M: pd.DataFrame) -> pd.DataFrame:
    A = M[M.start_year.between(2017, 2022) & (M.crowd != "limited")].copy()
    A["shot_gap"] = np.where(A.shots_valid, A.HS - A.AS, np.nan)
    A["sot_gap"] = np.where(A.shots_valid, A.HST - A.AST, np.nan)
    A["corner_gap"], A["foul_gap"] = A.HC - A.AC, A.HF - A.AF
    A["yellow_gap"], A["red_gap"] = A.HY - A.AY, A.HR - A.AR
    return A


def a2_crowds(M: pd.DataFrame, rng: np.random.Generator, B: int = 4000) -> dict:
    A = a2_frame(M)
    closed, crowds = A.crowd == "closed", A.crowd == "crowds"
    rows = []
    for col, label in A2_METRICS.items():
        a, b = A.loc[closed, col].dropna(), A.loc[crowds, col].dropna()
        lo, hi = boot_diff_ci(a.values, b.values, rng, B)
        rows.append({"measure (home − away)": label, "crowds": b.mean(), "closed": a.mean(),
                     "difference": a.mean() - b.mean(), "ci_low": lo, "ci_high": hi,
                     "p_welch": stats.ttest_ind(a, b, equal_var=False).pvalue, "n_closed": len(a), "n_crowds": len(b)})
    t4 = pd.DataFrame(rows)
    t4["p_holm"] = multipletests(t4.p_welch, method="holm")[1]

    variants = {
        "Primary (all closed vs 2017/18–2022/23 crowds)": (closed, crowds),
        "Exclude Dec 2020 (partial crowds)": (closed & ~A.dec2020, crowds),
        "Closed = 2020/21 season only": (closed & (A.start_year == 2020), crowds),
        "Baseline = 2018/19 + 2021/22 only": (closed, crowds & A.start_year.isin([2018, 2021])),
    }
    sens = []
    for name, (cm, bm) in variants.items():
        for col in ["pts_gap", "foul_gap", "yellow_gap"]:
            a, b = A.loc[cm, col].dropna(), A.loc[bm, col].dropna()
            lo, hi = boot_diff_ci(a.values, b.values, rng, B)
            sens.append({"variant": name, "measure": A2_METRICS[col], "difference": a.mean() - b.mean(),
                         "ci_low": lo, "ci_high": hi, "n_closed": len(a), "n_baseline": len(b)})
    return {"tables": {"tab04": t4, "tab05": pd.DataFrame(sens)},
            "summary": {"n_closed": int(closed.sum()), "n_crowds": int(crowds.sum())}}


# ----------------------------------------------------------------- A3
def a3_cards(M: pd.DataFrame, rng: np.random.Generator, B: int = 2000, min_matches: int = 50) -> dict:
    A = M[M.start_year >= 2000].copy()
    A["yellow_gap_AH"], A["foul_gap_AH"] = A.AY - A.HY, A.AF - A.HF
    s = A.groupby("start_year").agg(yellow_gap=("yellow_gap_AH", "mean"), foul_gap=("foul_gap_AH", "mean"),
                                    HY=("HY", "sum"), AY=("AY", "sum"), HF=("HF", "sum"), AF=("AF", "sum"))
    ci = A.groupby("start_year").yellow_gap_AH.apply(lambda x: boot_mean_ci(x.values, rng, B))
    s["lo"], s["hi"] = [c[0] for c in ci], [c[1] for c in ci]
    s["home_y_per_foul"], s["away_y_per_foul"] = s.HY / s.HF, s.AY / s.AF
    t6 = s.reset_index().assign(season=lambda d: d.start_year.map(season_label))

    R = A[(A.crowd != "limited") & A.shots_valid].copy()
    R["sot_gap"] = R.HST - R.AST
    R["closed"] = (R.crowd == "closed").astype(int)
    R["rules_2023"] = (R.start_year >= 2023).astype(int)
    R["trend"] = (R.start_year - 2012) / 10
    m1 = smf.ols("yellow_gap_AH ~ sot_gap + closed + rules_2023 + trend", data=R).fit(cov_type="HC3")
    m2 = smf.ols("yellow_gap_AH ~ sot_gap + foul_gap_AH + closed + rules_2023 + trend", data=R).fit(cov_type="HC3")

    def coef_table(m, name):
        c = m.conf_int()
        return pd.DataFrame({"model": name, "coef": m.params, "ci_low": c[0], "ci_high": c[1], "p": m.pvalues})
    t7 = pd.concat([coef_table(m1, "1: dominance"), coef_table(m2, "2: + fouls")]).reset_index(names="term")

    pool = A[A.crowd == "crowds"]
    F = pool.dropna(subset=["referee"]).copy()
    F["adj_gap"] = F.yellow_gap_AH - F.groupby("start_year").yellow_gap_AH.transform("mean")
    refs = F.groupby("referee").agg(matches=("adj_gap", "size"), raw_gap=("yellow_gap_AH", "mean"), adj_gap=("adj_gap", "mean"))
    refs = refs[refs.matches >= min_matches].sort_values("matches", ascending=False)
    sd = F.adj_gap.std()
    refs["limit95"], refs["limit998"] = 1.96 * sd / np.sqrt(refs.matches), 3.09 * sd / np.sqrt(refs.matches)
    refs["outside95"], refs["outside998"] = refs.adj_gap.abs() > refs.limit95, refs.adj_gap.abs() > refs.limit998

    summary = {"crowd_yellow_gap": pool.yellow_gap_AH.mean(),
               "home_yellow_per_foul": pool.HY.sum() / pool.HF.sum(), "away_yellow_per_foul": pool.AY.sum() / pool.AF.sum(),
               "regression_n": int(m1.nobs), "r2_model1": m1.rsquared, "r2_model2": m2.rsquared,
               "intercept_m1": m1.params["Intercept"], "intercept_m1_ci": tuple(m1.conf_int().loc["Intercept"]),
               "closed_m1": m1.params["closed"], "closed_m1_ci": tuple(m1.conf_int().loc["closed"]),
               "referees": len(refs), "referees_outside95": int(refs.outside95.sum()),
               "referees_outside998": int(refs.outside998.sum()), "share_referees_positive": (refs.raw_gap > 0).mean(),
               "funnel_sd": sd}
    return {"tables": {"tab06": t6, "tab07": t7, "tab08": refs.reset_index()}, "summary": summary}


# ----------------------------------------------------------------- A4
BEFORE, AFTER = [2017, 2018, 2021, 2022], [2023, 2024, 2025]


def a4_rules(M: pd.DataFrame, rng: np.random.Generator, goals_2526: pd.DataFrame | None = None, B: int = 3000) -> dict:
    A = M.copy()
    A["ht_goals"] = A.HTHG + A.HTAG
    A["h2_goals"] = A.total_goals - A.ht_goals
    A["yellows"] = A.HY + A.AY
    W = A[A.start_year.isin(BEFORE + AFTER)].copy()
    W["after"] = W.start_year.isin(AFTER).astype(int)
    rows = []
    for col, label in [("total_goals", "Goals per match"), ("ht_goals", "First-half goals"),
                       ("h2_goals", "Second-half goals"), ("yellows", "Yellow cards per match")]:
        g = smf.glm(f"{col} ~ after", data=W, family=sm.families.Poisson()).fit(cov_type="HC0")
        lo, hi = np.exp(g.conf_int().loc["after"])
        rows.append({"measure": label, "before": W.loc[W.after == 0, col].mean(), "after": W.loc[W.after == 1, col].mean(),
                     "rate_ratio": np.exp(g.params["after"]), "ci_low": lo, "ci_high": hi, "p": g.pvalues["after"]})
    b, a = W[W.after == 0], W[W.after == 1]
    sh_b, sh_a = b.h2_goals.sum() / b.total_goals.sum(), a.h2_goals.sum() / a.total_goals.sum()
    diffs = []
    for _ in range(B):
        bi, ai = rng.integers(0, len(b), len(b)), rng.integers(0, len(a), len(a))
        diffs.append(a.h2_goals.values[ai].sum() / a.total_goals.values[ai].sum()
                     - b.h2_goals.values[bi].sum() / b.total_goals.values[bi].sum())
    share_ci = tuple(np.percentile(diffs, [2.5, 97.5]))

    season_mean = A.groupby("start_year").total_goals.mean()
    usable = [y for y in season_mean.index if y not in (2019, 2020)]
    placebo = []
    for t in usable:
        post = [y for y in usable if y >= t][:3]
        pre = [y for y in usable if y < t][-4:]
        if len(post) == 3 and len(pre) == 4:
            placebo.append({"window_start": t, "change": season_mean[post].mean() / season_mean[pre].mean() - 1})
    placebo = pd.DataFrame(placebo)
    rank = int((placebo.change >= placebo.loc[placebo.window_start == AFTER[0], "change"].iloc[0]).sum())

    by_season = A.groupby("start_year").agg(goals=("total_goals", "mean"), h1=("ht_goals", "mean"),
                                            h2=("h2_goals", "mean"), yellows=("yellows", "mean"))
    by_season.loc[by_season.index < 1995, ["h1", "h2"]] = np.nan
    by_season.loc[by_season.index < 2000, "yellows"] = np.nan

    tables = {"tab09": pd.DataFrame(rows), "placebo": placebo, "by_season": by_season.reset_index()}
    if goals_2526 is not None and len(goals_2526):
        tables["tab10"] = goal_timing(goals_2526)
    return {"tables": tables,
            "summary": {"h2_share_before": sh_b, "h2_share_after": sh_a, "h2_share_diff_ci": share_ci,
                        "placebo_rank": rank, "placebo_windows": len(placebo)}}


def goal_timing(goals: pd.DataFrame) -> pd.DataFrame:
    order = ["1–45", "45+ (1st-half stoppage)", "46–90", "90+ (2nd-half stoppage)", "other"]
    period = np.select([(goals.minute <= 45) & (goals.added == 0), (goals.minute == 45) & (goals.added > 0),
                        (goals.minute <= 90) & (goals.added == 0), (goals.minute == 90) & (goals.added > 0)],
                       order[:4], "other")
    t = pd.Series(period).value_counts().reindex(order).fillna(0).astype(int).to_frame("goals")
    t["share"] = t.goals / t.goals.sum()
    return t.reset_index(names="period")


def goal_minute_bins(goals: pd.DataFrame) -> pd.DataFrame:
    """5-minute bins with separate stoppage-time bins (the corrected Fig 7 layout)."""
    rows = []
    for half, (start, stop) in enumerate([(1, 45), (46, 90)]):
        for lo in range(start, stop + 1, 5):
            rows.append({"bin": f"{lo}–{lo + 4}", "stoppage": False,
                         "goals": int(((goals.added == 0) & goals.minute.between(lo, lo + 4)).sum())})
        end = 45 if half == 0 else 90
        rows.append({"bin": f"{end}+", "stoppage": True, "goals": int(((goals.added > 0) & (goals.minute == end)).sum())})
    out = pd.DataFrame(rows)
    assert out.goals.sum() == len(goals), "every goal must fall in exactly one bin"
    return out


# ----------------------------------------------------------------- A5
def a5_goals(M: pd.DataFrame, rng: np.random.Generator, B: int = 2000) -> dict:
    rows, freq = [], []
    for side, col in [("Home", "FTHG"), ("Away", "FTAG")]:
        x = M[col].astype(int).values
        lam, n = x.mean(), len(x)
        obs = [int((x == k).sum()) for k in range(6)] + [int((x >= 6).sum())]
        exp = [n * poisson.pmf(k, lam) for k in range(6)] + [n * poisson.sf(5, lam)]
        chi2 = sum((o - e) ** 2 / e for o, e in zip(obs, exp))
        dof = len(obs) - 2
        idx = rng.integers(0, n, (B, n))
        bd = x[idx].var(axis=1, ddof=1) / x[idx].mean(axis=1)
        rows.append({"side": side, "mean_goals": lam, "dispersion": x.var(ddof=1) / lam,
                     "disp_ci_low": np.percentile(bd, 2.5), "disp_ci_high": np.percentile(bd, 97.5),
                     "chi2": chi2, "dof": dof, "p": stats.chi2.sf(chi2, dof),
                     "max_abs_share_diff": max(abs(o - e) / n for o, e in zip(obs, exp))})
        for k, (o, e) in enumerate(zip(obs, exp)):
            freq.append({"side": side, "goals": str(k) if k < 6 else "6+", "observed_share": o / n, "expected_share": e / n})
    r, p = stats.pearsonr(M.FTHG, M.FTAG)
    t = pd.DataFrame(rows)
    return {"tables": {"tab11": t, "frequencies": pd.DataFrame(freq)},
            "summary": {"home_away_corr": r, "home_away_corr_p": p, "home_to_away_ratio": t.mean_goals[0] / t.mean_goals[1]}}


# ----------------------------------------------------------------- A6
def a6_ht_ft(M: pd.DataFrame) -> dict:
    A = M[M.start_year >= 1995]
    order = ["H", "D", "A"]
    counts = pd.crosstab(A.HTR, A.FTR).reindex(index=order, columns=order)
    pct = counts.div(counts.sum(axis=1), axis=0)
    rows = []
    for who, trail, avoid, win in [("Home", "A", "A", "H"), ("Away", "H", "H", "A")]:
        d = A[A.HTR == trail]
        n = len(d)
        for outcome, k in [("avoided defeat", int((d.FTR != avoid).sum())), ("won", int((d.FTR == win).sum()))]:
            lo, hi = wilson(k, n)
            rows.append({"team trailing at half-time": who, "outcome": outcome, "rate": k / n, "ci_low": lo, "ci_high": hi, "n": n})
    return {"tables": {"tab12": pct.reset_index(), "tab12_counts": counts.reset_index(), "tab13": pd.DataFrame(rows)}, "summary": {}}


# ----------------------------------------------------------------- A7
def a7_shots(M: pd.DataFrame) -> dict:
    A = M[(M.start_year >= 2000) & M.shots_valid].copy()
    A["sot_gap"] = (A.HST - A.AST).clip(-8, 8)
    s = A.groupby("start_year").agg(HS=("HS", "sum"), AS=("AS", "sum"), HST=("HST", "sum"), AST=("AST", "sum"),
                                    HG=("FTHG", "sum"), AG=("FTAG", "sum"))
    s["home_shot_share"], s["home_sot_share"] = s.HS / (s.HS + s.AS), s.HST / (s.HST + s.AST)
    rows = []
    for gval, d in A.groupby("sot_gap"):
        n = len(d)
        for res, lab in [("H", "home win"), ("A", "away win")]:
            k = int((d.FTR == res).sum())
            lo, hi = wilson(k, n)
            rows.append({"sot_gap": gval, "result": lab, "rate": k / n, "ci_low": lo, "ci_high": hi, "n": n})
    conv = pd.DataFrame({"side": ["Home", "Away"],
                         "goals_per_shot": [A.FTHG.sum() / A.HS.sum(), A.FTAG.sum() / A.AS.sum()],
                         "goals_per_shot_on_target": [A.FTHG.sum() / A.HST.sum(), A.FTAG.sum() / A.AST.sum()],
                         "on_target_rate": [A.HST.sum() / A.HS.sum(), A.AST.sum() / A.AS.sum()]})
    return {"tables": {"tab14": s.reset_index(), "tab15": pd.DataFrame(rows), "conversion": conv},
            "summary": {"matches": len(A), "excluded_fd16": int(((M.start_year >= 2000) & ~M.shots_valid).sum())}}


# ----------------------------------------------------------------- A8
def leader_outcome(df: pd.DataFrame, gap: pd.Series) -> tuple[dict, int]:
    """Win/draw/loss shares for the team leading in `gap` (home − away); ties in gap excluded."""
    d = df[gap != 0]
    lead_home = gap[gap != 0] > 0
    won = np.where(lead_home, d.FTR == "H", d.FTR == "A")
    lost = np.where(lead_home, d.FTR == "A", d.FTR == "H")
    n = len(d)
    return {"won": won.sum() / n, "drew": (~won & ~lost).sum() / n, "lost": lost.sum() / n}, n


def a8_corners(M: pd.DataFrame) -> dict:
    A = M[M.start_year >= 2000].copy()
    cg = A.HC - A.AC
    rho_c = stats.spearmanr(cg, A.goal_gap)[0]
    V = A[A.shots_valid]
    sg = V.HST - V.AST
    rho_s = stats.spearmanr(sg, V.goal_gap)[0]
    oc, n_c = leader_outcome(A, cg)
    os_, n_s = leader_outcome(V, sg)
    t = pd.DataFrame([{"leader in": "Corners", "matches": n_c, **oc, "spearman_vs_goal_diff": rho_c},
                      {"leader in": "Shots on target", "matches": n_s, **os_, "spearman_vs_goal_diff": rho_s}])
    return {"tables": {"tab16": t}, "summary": {}}


# ----------------------------------------------------------------- A9
def league_tables(M: pd.DataFrame) -> pd.DataFrame:
    """On-pitch league tables (no administrative deductions)."""
    long = pd.concat([
        M.assign(team=M.HomeTeam, gf=M.FTHG, ga=M.FTAG, pts=M.home_pts, venue="home")[["start_year", "team", "gf", "ga", "pts", "venue"]],
        M.assign(team=M.AwayTeam, gf=M.FTAG, ga=M.FTHG, pts=M.away_pts, venue="away")[["start_year", "team", "gf", "ga", "pts", "venue"]]])
    t = long.groupby(["start_year", "team"]).agg(
        P=("pts", "size"), W=("pts", lambda x: (x == 3).sum()), D=("pts", lambda x: (x == 1).sum()),
        L=("pts", lambda x: (x == 0).sum()), GF=("gf", "sum"), GA=("ga", "sum"), Pts=("pts", "sum")).reset_index()
    venue = long.pivot_table(index=["start_year", "team"], columns="venue", values="pts", aggfunc="mean").reset_index()
    t = t.merge(venue, on=["start_year", "team"]).rename(columns={"home": "home_ppg", "away": "away_ppg"})
    t["GD"], t["PPG"], t["home_edge"] = t.GF - t.GA, t.Pts / t.P, t.home_ppg - t.away_ppg
    t = t.sort_values(["start_year", "Pts", "GD", "GF"], ascending=[True, False, False, False])
    t["pos"] = t.groupby("start_year").cumcount() + 1
    return t.assign(season=t.start_year.map(season_label)).reset_index(drop=True)


def a9_balance(M: pd.DataFrame) -> dict:
    t = league_tables(M)
    champs = t[t.pos == 1].set_index("start_year")
    second = t[t.pos == 2].set_index("start_year")
    bal = t.groupby("start_year").agg(ppg_sd=("PPG", "std"), champion_ppg=("PPG", "max"))
    bal["title_margin_pts"] = champs.Pts - second.Pts
    trend = smf.ols("ppg_sd ~ t", data=bal.assign(t=(bal.index - 2009) / 10)).fit(cov_type="HC3")
    r, p = stats.pearsonr(t.PPG, t.home_edge)
    sanity = {
        "arsenal_2003_unbeaten": int(t[(t.start_year == 2003) & (t.team == "Arsenal")].L.iloc[0]) == 0,
        "leicester_2015_champions": champs.loc[2015, "team"] == "Leicester",
        "man_city_2017_100_points": int(t[(t.start_year == 2017) & (t.team == "Man City")].Pts.iloc[0]) == 100,
    }
    return {"tables": {"tab17": t, "tab18": bal.reset_index()},
            "summary": {"ppg_sd_trend": trend.params["t"], "ppg_sd_trend_ci": tuple(trend.conf_int().loc["t"]),
                        "strength_edge_r": r, "strength_edge_p": p, "sanity": sanity,
                        "champions": champs.team.to_dict()}}


def run_all(M: pd.DataFrame, seed: int = 42, goals_2526: pd.DataFrame | None = None) -> dict:
    """Run A1-A9 with one seeded generator (order fixed, so results are reproducible)."""
    rng = np.random.default_rng(seed)
    return {"A1": a1_home_advantage(M, rng), "A2": a2_crowds(M, rng), "A3": a3_cards(M, rng),
            "A4": a4_rules(M, rng, goals_2526), "A5": a5_goals(M, rng), "A6": a6_ht_ft(M),
            "A7": a7_shots(M), "A8": a8_corners(M), "A9": a9_balance(M)}
