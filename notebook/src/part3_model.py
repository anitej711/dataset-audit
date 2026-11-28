# %% [markdown]
# ## 6. A10 · How predictable are results before kick-off? (compact, secondary)
# This section is deliberately short. Its role in the project is to ask **how much pre-match information explains results**, and whether a model trained on matches with crowds misjudges the closed-doors season.
#
# **Features (all known before kick-off):**
# - **Elo ratings:** K = 20, home bonus = 60 points, ratings pulled 20% back toward 1,500 each summer. Promoted teams start at the average of the previous season's three lowest ratings. These values are common defaults chosen in advance, **not tuned on the test seasons.**
# - **Rolling averages over each team's previous 5 league matches:** points, goals for and against, shots on target for and against. FD-16 shot values are treated as missing.
#
# **Models:** base rates · Elo only · Elo + form (multinomial logistic regression). The **betting market** (closing average odds, margin removed) is a benchmark only and **never a feature**.
#
# **Evaluation:** walk-forward. For each test season 2019/20 → 2025/26, train on 2001/02 up to the previous season, then predict that season. Metrics: log loss, ranked probability score (RPS), Brier score (lower is better for all three) and accuracy.
#
# **Leakage controls (each one checked by code below):** (1) features use only earlier matches; (2) training seasons always end before the test season; (3) missing-value filling and scaling are fitted on training data only (inside the pipeline); (4) no odds among the features; (5) the current season is not used.

# %%
K_ELO, HFA, CARRY = 20, 60, 0.8
P = fd.sort_values(["date", "source_line"]).reset_index(drop=True)
ratings, prev_teams = {}, []
elo_h, elo_a = np.zeros(len(P)), np.zeros(len(P))
for y, season in P.groupby("start_year", sort=True):
    teams = set(season.HomeTeam) | set(season.AwayTeam)        # known from the fixture list before the season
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
P["elo_diff"] = elo_h - elo_a

# Rolling form: one row per team per match, shifted so a match never sees itself
sot_h = np.where(P.shots_valid, P.HST, np.nan); sot_a = np.where(P.shots_valid, P.AST, np.nan)
tl = pd.concat([
    pd.DataFrame({"mid": P.index, "date": P.date, "team": P.HomeTeam, "pts": P.home_pts, "gf": P.FTHG, "ga": P.FTAG, "sotf": sot_h, "sota": sot_a}),
    pd.DataFrame({"mid": P.index, "date": P.date, "team": P.AwayTeam, "pts": P.away_pts, "gf": P.FTAG, "ga": P.FTHG, "sotf": sot_a, "sota": sot_h}),
]).sort_values(["team", "date"])
feat_cols = ["pts", "gf", "ga", "sotf", "sota"]
grp = tl.groupby("team")
for c in feat_cols:
    tl[f"r_{c}"] = grp[c].transform(lambda s: s.shift(1).rolling(5, min_periods=3).mean())
tl["last_used_date"] = grp["date"].shift(1)
assert (tl.last_used_date.dropna() < tl.loc[tl.last_used_date.notna(), "date"]).all(), "leakage: feature uses a same-day/future match"
roll = tl.set_index(["mid", "team"])[[f"r_{c}" for c in feat_cols]]
for side, col in [("h", "HomeTeam"), ("a", "AwayTeam")]:
    idx = pd.MultiIndex.from_arrays([P.index, P[col]])
    vals = roll.reindex(idx).to_numpy()
    for j, c in enumerate(feat_cols):
        P[f"{side}_{c}"] = vals[:, j]
for c in feat_cols:
    P[f"d_{c}"] = P[f"h_{c}"] - P[f"a_{c}"]
FEATURES = ["elo_diff"] + [f"d_{c}" for c in feat_cols]
assert not any(o in f for f in FEATURES for o in ["B365", "Avg", "odds"]), "odds must not be features"
print("Leakage checks passed: every rolling feature uses only earlier matches; no odds in features.")
P[["date", "HomeTeam", "AwayTeam", "elo_diff", "d_pts", "d_sotf"]].dropna().tail(3).round({"elo_diff": 1, "d_pts": 2, "d_sotf": 2})

# %%
CLASSES = ["H", "D", "A"]
def onehot(y): return np.column_stack([(y == c).astype(float) for c in CLASSES])
def metrics_for(prob, y):
    o = onehot(y); eps = 1e-12
    cum_p, cum_o = np.cumsum(prob, 1)[:, :2], np.cumsum(o, 1)[:, :2]
    return {"log_loss": -np.mean(np.log(np.clip((prob * o).sum(1), eps, 1))),
            "rps": np.mean(((cum_p - cum_o) ** 2).sum(1) / 2), "brier": np.mean(((prob - o) ** 2).sum(1)),
            "accuracy": np.mean(prob.argmax(1) == o.argmax(1))}

def fit_predict(train, test, cols):
    model = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression(max_iter=2000))
    model.fit(train[cols], train.FTR)
    raw = model.predict_proba(test[cols])
    return raw[:, [list(model.classes_).index(c) for c in CLASSES]]

TEST_YEARS = list(range(2019, 2026))
preds = []
for t in TEST_YEARS:
    train = P[(P.start_year >= 2001) & (P.start_year < t)]
    test = P[P.start_year == t].copy()
    assert train.start_year.max() < t and (test.start_year < CURRENT_YEAR).all()
    base = train.FTR.value_counts(normalize=True).reindex(CLASSES).values
    test_probs = {"Base rates": np.tile(base, (len(test), 1)),
                  "Elo only": fit_predict(train, test, ["elo_diff"]),
                  "Elo + form": fit_predict(train, test, FEATURES)}
    odds = 1 / test[["AvgCH", "AvgCD", "AvgCA"]].to_numpy(dtype=float)
    test_probs["Market (closing odds)"] = odds / odds.sum(1, keepdims=True)
    for name, pr in test_probs.items():
        preds.append(pd.DataFrame({"start_year": t, "model": name, "FTR": test.FTR.values, "crowd": test.crowd.values,
                                   "pH": pr[:, 0], "pD": pr[:, 1], "pA": pr[:, 2]}))
preds = pd.concat(preds, ignore_index=True)
assert preds.groupby("model").pH.apply(lambda s: s.notna().all()).all(), "missing predictions (e.g. odds)"

overall_m = pd.DataFrame({m: metrics_for(g[["pH", "pD", "pA"]].to_numpy(), g.FTR.to_numpy()) for m, g in preds.groupby("model", sort=False)}).T
ps_rows = [{"model": m, "season": season_label(y), "log_loss": metrics_for(g[["pH", "pD", "pA"]].to_numpy(), g.FTR.to_numpy())["log_loss"]}
           for (m, y), g in preds.groupby(["model", "start_year"], sort=False)]
per_season = pd.DataFrame(ps_rows).pivot(index="model", columns="season", values="log_loss").reindex(preds.model.unique())
save_table(overall_m.reset_index(names="model").round(4), "tab19_prediction_metrics")
save_table(per_season.reset_index().round(4), "tab20_prediction_logloss_by_season")
print(f"Test matches: {len(preds) // 4:,} (2019/20–2025/26).")
overall_m.round(4)

# %%
ef = preds[preds.model == "Elo + form"]
season_cal = ef.groupby("start_year").agg(predicted_home_win=("pH", "mean"), actual_home_win=("FTR", lambda x: (x == "H").mean()))
fig, axes = plt.subplots(1, 2, figsize=(12, 4.3))
ax = axes[0]
for name, colr in [("Elo + form", HOME), ("Market (closing odds)", INK2)]:
    g = preds[preds.model == name].copy(); g["bin"] = pd.qcut(g.pH, 10, duplicates="drop")
    c = g.groupby("bin", observed=True).agg(p=("pH", "mean"), k=("FTR", lambda x: (x == "H").sum()), n=("FTR", "size"))
    lo, hi = wilson(c.k, c.n)
    ax.errorbar(c.p * 100, c.k / c.n * 100, yerr=[(c.k / c.n - lo) * 100, (hi - c.k / c.n) * 100], fmt="o-", color=colr, ms=5, capsize=0, label=name)
ax.plot([0, 100], [0, 100], color=NEUTRAL, ls="--", lw=1); ax.set_xlim(0, 100); ax.set_ylim(0, 100)
ax.set_xlabel("predicted P(home win), %"); ax.set_ylabel("observed home-win rate, %"); ax.legend()
ax.set_title("A10 · Calibration (deciles, 95% CI)")
ax = axes[1]
x = np.arange(len(season_cal))
ax.vlines(x, season_cal.predicted_home_win * 100, season_cal.actual_home_win * 100, color=GRID, lw=3, zorder=1)
ax.scatter(x, season_cal.predicted_home_win * 100, s=60, facecolor="white", edgecolor=INK2, lw=2, zorder=3, label="Predicted (Elo + form)")
ax.scatter(x, season_cal.actual_home_win * 100, s=60, color=HOME, zorder=4, label="Actual")
ax.set_xticks(x); ax.set_xticklabels([season_label(y) for y in season_cal.index], fontsize=8.5)
ax.set_ylabel("home-win rate, % (axis does not start at 0)"); ax.legend(loc="lower right")
ax.set_title("A10 · Predicted vs actual home wins by test season")
fig.tight_layout(); save_fig(fig, "fig13_prediction")
print(f"2020/21 (closed doors): model expected {season_cal.loc[2020, 'predicted_home_win']:.1%} home wins; actual {season_cal.loc[2020, 'actual_home_win']:.1%}")
per_season.round(3)

# %% [markdown]
# **Interpretation (A10).**
# - **Pooled over 2,660 test matches:**
#
# | Model | Log loss | RPS | Accuracy |
# |---|---|---|---|
# | Base rates | 1.073 | 0.234 | 43.4% |
# | Elo only | 0.989 | 0.205 | 52.9% |
# | **Elo + form** | **0.987** | **0.204** | **52.9%** |
# | Market (benchmark) | 0.964 | 0.197 | 55.0% |
#
# - Pre-match strength explains a lot. Recent form adds almost nothing on top of Elo. **The market stays clearly better** in every test season, and the model doesn't come close to beating it.
# - **The closed-doors season is the model's worst:** trained on crowd seasons, it expected **46.6% home wins in 2020/21; the actual figure was 37.9%**. That 8.7-point miss is the largest of the seven test seasons; the next largest is 5.4 points in 2024/25. (On log loss, 2020/21 and 2025/26 are joint-worst at about 1.04.) A model that has "learned" home advantage misjudges a season without crowds, which matches A1 and A2.
#
# **Caveats.** Seven test seasons; Elo settings not tuned; no injuries, line-ups or schedule data; current season not evaluated.

