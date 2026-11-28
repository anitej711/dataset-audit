# %% [markdown]
# ## 5. Exploratory analyses
# Each analysis follows the same pattern: **question → data window → method → chart → result → caveats**.
# Uncertainty is shown as **95% confidence intervals**: percentile bootstrap (resampling matches) for means, Wilson intervals for proportions, robust (HC3) standard errors for regressions. Wherever several hypothesis tests are run together, p-values are adjusted with the **Holm** method.

# %% [markdown]
# ---
# ### A1 · How big is home advantage, and has it changed? (RQ1)
# **Window:** all completed seasons, 1993/94–2025/26 (12,704 matches).
# **Measures:** home / draw / away win shares; the **points gap** per match = home points − away points (+3 home win, 0 draw, −3 away win), so its mean is the average number of extra points the home side collects.
# **Method:** a mean with bootstrap CI per season, plus a linear trend fitted to every match (OLS with HC3 standard errors), reported per decade.

# %%
yrs = sorted(M.start_year.unique())
a1 = M.groupby("start_year").agg(
    matches=("FTR", "size"), home_win=("FTR", lambda x: (x == "H").mean()),
    draw=("FTR", lambda x: (x == "D").mean()), away_win=("FTR", lambda x: (x == "A").mean()),
    pts_gap=("pts_gap", "mean"), goal_gap=("goal_gap", "mean"))
ci = M.groupby("start_year")["pts_gap"].apply(lambda x: boot_mean_ci(x.values, B=2000))
a1["pts_gap_lo"], a1["pts_gap_hi"] = [c[0] for c in ci], [c[1] for c in ci]

M["decade_t"] = (M.start_year - 2009) / 10          # centred season index, in decades
trend_all = smf.ols("pts_gap ~ decade_t", data=M).fit(cov_type="HC3")
trend_crowd = smf.ols("pts_gap ~ decade_t", data=M[M.crowd == "crowds"]).fit(cov_type="HC3")

fig, axes = plt.subplots(2, 1, figsize=(11, 7.2), sharex=True, gridspec_kw={"height_ratios": [1, 1.15]})
ax = axes[0]
ax.plot(a1.index, a1.home_win * 100, color=HOME, label="Home win")
ax.plot(a1.index, a1.away_win * 100, color=AWAY, label="Away win")
ax.plot(a1.index, a1.draw * 100, color=NEUTRAL, label="Draw")
for lbl, col, y in [("Home win", HOME, a1.home_win.iloc[-1]), ("Away win", AWAY, a1.away_win.iloc[-1]),
                    ("Draw", NEUTRAL, a1.draw.iloc[-1])]:
    ax.annotate(lbl, (a1.index[-1], y * 100), xytext=(6, 0), textcoords="offset points", color=INK2, va="center", fontsize=9)
ax.set_ylabel("% of matches"); ax.set_title("A1 · Result shares by season (lines labelled at right)")
ax = axes[1]
ax.fill_between(a1.index, a1.pts_gap_lo, a1.pts_gap_hi, color=HOME, alpha=0.18, lw=0, label="95% CI")
ax.plot(a1.index, a1.pts_gap, color=HOME, marker="o", ms=4, label="Mean points gap (home − away)")
xs_ = np.array(yrs); ax.plot(xs_, trend_crowd.params["Intercept"] + trend_crowd.params["decade_t"] * (xs_ - 2009) / 10,
                            color=INK2, ls="--", lw=1.5, label="Linear trend (crowd matches)")
ax.axvspan(2019.5, 2020.5, color=NEUTRAL, alpha=0.2, lw=0)
ax.text(2020, ax.get_ylim()[1] * 0.97 if ax.get_ylim()[1] > 0 else 0.9, "closed\ndoors", ha="center", va="top", fontsize=8, color=INK2)
ax.axhline(0, color=INK, lw=0.8)
ax.set_ylabel("extra points per match for home side"); ax.set_title("A1 · Home advantage in points per match")
ax.legend(loc="lower left"); season_ticks(ax, yrs)
save_fig(fig, "fig02_home_advantage_trend")

overall = {"home_win": (M.FTR == "H").mean(), "draw": (M.FTR == "D").mean(), "away_win": (M.FTR == "A").mean(),
           "home_ppg": M.home_pts.mean(), "away_ppg": M.away_pts.mean()}
slope, (slo, shi) = trend_crowd.params["decade_t"], trend_crowd.conf_int().loc["decade_t"]
print(f"All completed seasons: home win {overall['home_win']:.1%}, draw {overall['draw']:.1%}, away win {overall['away_win']:.1%}")
print(f"Home side earns {overall['home_ppg']:.2f} pts/match vs away {overall['away_ppg']:.2f} → gap {overall['home_ppg'] - overall['away_ppg']:.2f}")
print(f"Trend in points gap (crowd matches): {slope:+.3f} per decade, 95% CI [{slo:+.3f}, {shi:+.3f}]")
print(f"Trend (all matches incl. closed doors): {trend_all.params['decade_t']:+.3f} per decade, "
      f"95% CI [{trend_all.conf_int().loc['decade_t', 0]:+.3f}, {trend_all.conf_int().loc['decade_t', 1]:+.3f}]")
print(f"2020/21: points gap {a1.loc[2020, 'pts_gap']:+.2f} (CI {a1.loc[2020, 'pts_gap_lo']:+.2f} to {a1.loc[2020, 'pts_gap_hi']:+.2f}); "
      f"home win {a1.loc[2020, 'home_win']:.1%} vs away win {a1.loc[2020, 'away_win']:.1%}")
tab_a1 = a1.reset_index().assign(season=lambda d: d.start_year.map(season_label))
save_table(tab_a1.round(4), "tab03_home_advantage_by_season")
tab_a1.tail(8).round(3)

# %% [markdown]
# **Interpretation (A1).** _Numbers as printed above (run of 29 Oct 2026; completed seasons don't change between runs)._
# - Across 12,704 matches, home sides **won 45.6%, drew 25.6% and lost 28.8%**, collecting **1.62 vs 1.12 points per match**: an average bonus of **0.50 points every time a team plays at home.**
# - The bonus is **shrinking**: −0.072 points per decade in crowd matches (95% CI −0.119 to −0.025). Season averages fall from about 0.6 in the 1990s/2000s to about 0.48 in the 2010s.
# - **2020/21 is the only season in which away wins (40.3%) outnumbered home wins (37.9%).** Its points gap, −0.07 (95% CI −0.33 to +0.18), can't be told apart from zero.
#
# **Caveat.** A1 is descriptive. The long decline could reflect tactics, travel, pitch quality, refereeing technology (VAR from 2019/20) and more. This data can't separate them.

# %% [markdown]
# ---
# ### A2 · What changed without crowds? (RQ2)
# **Design:** a natural experiment. Crowds disappeared for reasons unrelated to football. **Closed** = 17 Jun 2020 – 17 May 2021 (452 matches). **Crowds** = the surrounding seasons 2017/18–2022/23 with fans (1,808 matches). The 20 limited-crowd matches of May 2021 are excluded. 2023/24 onwards is left out of the baseline because the rule changes studied in A4 would confound it.
# **Measures** (all **home − away**, per match): points, goals, shots, shots on target, corners, fouls, yellow cards, red cards. The 3 FD-16 rows are excluded from the shot measures only.
# **Method:** difference in means (closed − crowds) with a 95% bootstrap CI, Welch t-test, Holm correction across the 8 tests.

# %%
A2 = M[M.start_year.between(2017, 2022) & (M.crowd != "limited")].copy()
A2["shot_gap"] = np.where(A2.shots_valid, A2.HS - A2.AS, np.nan)
A2["sot_gap"] = np.where(A2.shots_valid, A2.HST - A2.AST, np.nan)
A2["corner_gap"] = A2.HC - A2.AC; A2["foul_gap"] = A2.HF - A2.AF
A2["yellow_gap"] = A2.HY - A2.AY; A2["red_gap"] = A2.HR - A2.AR
metrics = {"pts_gap": "Points", "goal_gap": "Goals", "shot_gap": "Shots", "sot_gap": "Shots on target",
           "corner_gap": "Corners", "foul_gap": "Fouls committed", "yellow_gap": "Yellow cards", "red_gap": "Red cards"}

def compare(df, closed_mask, crowd_mask):
    rows = []
    for col, label in metrics.items():
        a, b = df.loc[closed_mask, col].dropna(), df.loc[crowd_mask, col].dropna()
        lo, hi = boot_diff_ci(a.values, b.values)
        rows.append({"measure (home − away)": label, "crowds": b.mean(), "closed": a.mean(), "difference": a.mean() - b.mean(),
                     "ci_low": lo, "ci_high": hi, "p_welch": stats.ttest_ind(a, b, equal_var=False).pvalue,
                     "n_closed": len(a), "n_crowds": len(b)})
    out = pd.DataFrame(rows)
    out["p_holm"] = multipletests(out.p_welch, method="holm")[1]
    return out

closed, crowds = A2.crowd == "closed", A2.crowd == "crowds"
a2 = compare(A2, closed, crowds)

fig, axes = plt.subplots(2, 4, figsize=(12, 5.6))
for ax, (_, r), col in zip(axes.flat, a2.iterrows(), metrics):
    for i, (grp, mask, colr) in enumerate([("Crowds", crowds, NEUTRAL), ("Closed", closed, THIRD)]):
        vals = A2.loc[mask, col].dropna().values
        m_, (l_, h_) = vals.mean(), boot_mean_ci(vals, B=2000)
        ax.errorbar(i, m_, yerr=[[m_ - l_], [h_ - m_]], fmt="o", ms=8, color=colr, capsize=0, lw=2)
    ax.axhline(0, color=INK, lw=0.8); ax.set_xlim(-0.6, 1.6); ax.set_xticks([0, 1]); ax.set_xticklabels(["Crowds", "Closed"])
    ax.set_title(r["measure (home − away)"], fontsize=10)
    ax.set_xlabel(f"Δ {r.difference:+.2f} · Holm p = {r.p_holm:.3f}", fontsize=8.5)
fig.suptitle("A2 · Home − away gap per match: crowds (2017/18–2022/23) vs closed doors (Jun 2020 – May 2021)",
             x=0.01, ha="left", fontweight="bold", fontsize=12)
fig.tight_layout()
save_fig(fig, "fig03_crowds_vs_closed")

save_table(a2.round(4), "tab04_crowds_vs_closed")
a2.round(3)

# %% [markdown]
# **Sensitivity checks.** Do the main differences survive if we (i) drop December 2020, when some grounds admitted up to 2,000 fans; (ii) use only the 2020/21 season as "closed"; (iii) compare only with the two seasons either side (2018/19 and 2021/22)?

# %%
sens_rows = []
variants = {
    "Primary (all closed vs 2017/18–2022/23 crowds)": (closed, crowds),
    "Exclude Dec 2020 (partial crowds)": (closed & ~A2.dec2020, crowds),
    "Closed = 2020/21 season only": (closed & (A2.start_year == 2020), crowds),
    "Baseline = 2018/19 + 2021/22 only": (closed, crowds & A2.start_year.isin([2018, 2021])),
}
for name, (cm, bm) in variants.items():
    for col in ["pts_gap", "foul_gap", "yellow_gap"]:
        a, b = A2.loc[cm, col].dropna(), A2.loc[bm, col].dropna()
        lo, hi = boot_diff_ci(a.values, b.values)
        sens_rows.append({"variant": name, "measure": metrics[col], "difference": a.mean() - b.mean(),
                          "ci_low": lo, "ci_high": hi, "n_closed": len(a), "n_baseline": len(b)})
sens = save_table(pd.DataFrame(sens_rows).round(3), "tab05_crowds_sensitivity")
sens.pivot(index="variant", columns="measure", values="difference")

# %% [markdown]
# **Interpretation (A2).**
# - **Results:** the home points gap fell from **+0.45 to +0.01** per match (Δ −0.43, 95% CI −0.70 to −0.16, Holm p = 0.013). In effect, home advantage disappeared.
# - **Play:** the home shot advantage roughly **halved** (+2.57 → +1.23 shots; Holm p = 0.024). Shots on target, goals and corners moved the same way, but their adjusted p-values are above 0.05.
# - **Refereeing:** with crowds, home teams were penalised for **0.28 fewer fouls** than away teams. Without crowds they were penalised for **0.50 more** (Δ +0.78, Holm p = 0.010). The yellow-card gap closed from −0.16 to 0.00 (Δ +0.16, CI +0.01 to +0.32), but **after Holm correction it is not significant (p = 0.17)**, so it is reported as suggestive only.
# - **Robustness:** the points and fouls changes keep the same sign and stay clear of zero in all four sensitivity variants. The yellow-card change is positive in all four, but its CI excludes zero in only two.
#
# **What this does and doesn't show.** The pattern fits crowds affecting both how teams play and how fouls are called. Note that fouls in this data are *fouls given by the referee*, so the foul flip can't be split into "players behaved differently" versus "referees called differently". Other things also changed in this period (five substitutes, a compressed schedule, a long break). This is evidence of association from one natural experiment, consistent with the multi-league studies in Section 9, **not proof of cause.**

# %% [markdown]
# ---
# ### A3 · Do referees discipline away teams more? (RQ3)
# **Window:** 2000/01–2025/26 (referee, foul and card data). **Measure:** the **away − home yellow-card gap** per match (positive = away side booked more).
# **Three views:**
# 1. The trend by season, plus yellow cards *per foul* for each side (does an away foul get booked more often?).
# 2. A regression asking whether the gap survives once match dominance is accounted for. Away teams usually defend more, and defending produces fouls and cards, so a raw gap isn't evidence of bias.
# 3. Referee-level variation, as a funnel plot.

# %%
A3 = M[M.start_year >= 2000].copy()
A3["yellow_gap_AH"] = A3.AY - A3.HY
A3["foul_gap_AH"] = A3.AF - A3.HF
s3 = A3.groupby("start_year").agg(yellow_gap=("yellow_gap_AH", "mean"), foul_gap=("foul_gap_AH", "mean"),
                                  HY=("HY", "sum"), AY=("AY", "sum"), HF=("HF", "sum"), AF=("AF", "sum"))
ci3 = A3.groupby("start_year")["yellow_gap_AH"].apply(lambda x: boot_mean_ci(x.values, B=2000))
s3["lo"], s3["hi"] = [c[0] for c in ci3], [c[1] for c in ci3]
s3["home_y_per_foul"], s3["away_y_per_foul"] = s3.HY / s3.HF, s3.AY / s3.AF
yrs3 = list(s3.index)

fig, axes = plt.subplots(1, 2, figsize=(12, 4.4))
ax = axes[0]
ax.fill_between(yrs3, s3.lo, s3.hi, color=AWAY, alpha=0.18, lw=0)
ax.plot(yrs3, s3.yellow_gap, color=AWAY, marker="o", ms=4, label="Yellow cards (away − home)")
ax.plot(yrs3, s3.foul_gap, color=INK2, ls="--", lw=1.5, label="Fouls committed (away − home)")
ax.axhline(0, color=INK, lw=0.8); ax.axvspan(2019.5, 2020.5, color=NEUTRAL, alpha=0.2, lw=0)
ax.axvline(2022.5, color=INK2, lw=1, ls=":"); ax.text(2022.6, ax.get_ylim()[1] * 0.92, "2023/24\nrule changes", fontsize=8, color=INK2)
ax.set_title("A3 · Away − home gap per match"); ax.legend(loc="lower left", fontsize=8.5); season_ticks(ax, yrs3, 5)
ax = axes[1]
ax.plot(yrs3, s3.home_y_per_foul, color=HOME, label="Home team"); ax.plot(yrs3, s3.away_y_per_foul, color=AWAY, label="Away team")
ax.axvspan(2019.5, 2020.5, color=NEUTRAL, alpha=0.2, lw=0)
ax.set_title("A3 · Yellow cards per foul committed"); ax.set_ylabel("yellows ÷ fouls"); ax.legend(); season_ticks(ax, yrs3, 5)
fig.tight_layout(); save_fig(fig, "fig04_cards_fouls_trend")

pool = A3[A3.crowd == "crowds"]
print(f"Crowd matches 2000/01–2025/26: away − home yellows = {pool.yellow_gap_AH.mean():+.3f} per match "
      f"(95% CI {boot_mean_ci(pool.yellow_gap_AH.values)[0]:+.3f} to {boot_mean_ci(pool.yellow_gap_AH.values)[1]:+.3f})")
print(f"Yellows per foul (crowd matches): home {pool.HY.sum() / pool.HF.sum():.3f}, away {pool.AY.sum() / pool.AF.sum():.3f}")
save_table(s3.reset_index().assign(season=lambda d: d.start_year.map(season_label)).round(4), "tab06_cards_by_season")

# %% [markdown]
# **Regression: is the card gap explained by match dominance?** Per match, the yellow-card gap (away − home) is regressed on:
# - `sot_gap` = home − away shots on target (who was on top);
# - `closed` = played without crowds;
# - `rules_2023` = 2023/24 onwards;
# - a linear season trend.
#
# Model 2 also adds the foul gap. **Caution:** fouls are themselves referee decisions, so controlling for them may absorb part of any referee effect. Model 1 is the cleaner test. The intercept is the gap expected in a crowd match in about 2012, with equal shots on target (and, in Model 2, equal fouls).

# %%
R = A3[(A3.crowd != "limited") & A3.shots_valid].copy()
R["sot_gap"] = R.HST - R.AST
R["closed"] = (R.crowd == "closed").astype(int)
R["rules_2023"] = (R.start_year >= 2023).astype(int)
R["trend"] = (R.start_year - 2012) / 10
m1 = smf.ols("yellow_gap_AH ~ sot_gap + closed + rules_2023 + trend", data=R).fit(cov_type="HC3")
m2 = smf.ols("yellow_gap_AH ~ sot_gap + foul_gap_AH + closed + rules_2023 + trend", data=R).fit(cov_type="HC3")
def coef_table(m, name):
    c = m.conf_int(); return pd.DataFrame({"model": name, "coef": m.params, "ci_low": c[0], "ci_high": c[1], "p": m.pvalues})
reg = pd.concat([coef_table(m1, "1: dominance"), coef_table(m2, "2: + fouls")]).reset_index(names="term")
save_table(reg.round(4), "tab07_card_gap_regression")
print(f"n = {int(m1.nobs):,} matches (3 FD-16 rows and 20 limited-crowd matches excluded). "
      f"R² model 1 = {m1.rsquared:.3f}, model 2 = {m2.rsquared:.3f}")
reg.round(3)

# %% [markdown]
# **Referees: is the away penalty a few individuals or everyone?** Each referee with **≥ 50 matches** (2000/01–2025/26, crowd matches) gets a mean *season-adjusted* gap: each match's gap minus that season's league average, so referees from high-card eras aren't penalised for the era. The funnel shows how far a referee's mean can drift from zero **by chance alone** given their number of matches (95% and 99.8% limits).

# %%
F = A3[A3.crowd == "crowds"].dropna(subset=["referee"]).copy()
F["adj_gap"] = F.yellow_gap_AH - F.groupby("start_year").yellow_gap_AH.transform("mean")
refs = F.groupby("referee").agg(matches=("adj_gap", "size"), raw_gap=("yellow_gap_AH", "mean"), adj_gap=("adj_gap", "mean"))
refs = refs[refs.matches >= 50].sort_values("matches", ascending=False)
sd = F.adj_gap.std()
refs["limit95"], refs["limit998"] = 1.96 * sd / np.sqrt(refs.matches), 3.09 * sd / np.sqrt(refs.matches)
refs["outside95"] = refs.adj_gap.abs() > refs.limit95
refs["outside998"] = refs.adj_gap.abs() > refs.limit998

fig, ax = plt.subplots(figsize=(10, 4.8))
n_ = np.linspace(refs.matches.min() * 0.9, refs.matches.max() * 1.05, 200)
for z, ls in [(1.96, "--"), (3.09, ":")]:
    ax.plot(n_, z * sd / np.sqrt(n_), color=INK2, ls=ls, lw=1.2); ax.plot(n_, -z * sd / np.sqrt(n_), color=INK2, ls=ls, lw=1.2)
ax.scatter(refs.matches[~refs.outside95], refs.adj_gap[~refs.outside95], s=34, color=NEUTRAL, edgecolor="white", lw=1, zorder=3, label="inside 95% limits")
ax.scatter(refs.matches[refs.outside95], refs.adj_gap[refs.outside95], s=40, color=INK, edgecolor="white", lw=1, zorder=4, label="outside 95% limits")
ax.legend(loc="upper right")
for name, r in refs[refs.outside998].iterrows():
    ax.annotate(name, (r.matches, r.adj_gap), xytext=(5, 4), textcoords="offset points", fontsize=8, color=INK2)
ax.axhline(0, color=INK, lw=0.8)
ax.set_xlabel("matches refereed (crowd matches, 2000/01–2025/26)"); ax.set_ylabel("mean away − home yellows\nvs season average")
ax.set_title("A3 · Referee funnel plot (dashed = 95%, dotted = 99.8% chance limits)")
save_fig(fig, "fig05_referee_funnel")
print(f"{len(refs)} referees with ≥50 matches; outside 95% limits: {int(refs.outside95.sum())} "
      f"(≈{0.05 * len(refs):.1f} expected by chance); outside 99.8%: {int(refs.outside998.sum())}")
print(f"Share of these referees whose RAW away − home gap is positive: {(refs.raw_gap > 0).mean():.0%}")
save_table(refs.reset_index().round(4), "tab08_referees")

# %% [markdown]
# **Interpretation (A3).**
# - **The away penalty is consistent:** in crowd matches from 2000/01, away teams received **+0.34 more yellow cards per match** (95% CI +0.31 to +0.38). Per foul given, away teams were booked **0.154 times vs 0.131 for home teams**, about 18% more often.
# - **It isn't just dominance:** holding shots on target equal (Model 1), the expected gap is still **+0.25** (CI +0.22 to +0.29). In closed-doors matches it was **0.17 smaller** (CI −0.32 to −0.02), about two-thirds of the gap.
# - **Most of the closed-doors change runs through fouls:** once fouls are added (Model 2), the closed-doors coefficient shrinks to −0.09 and its CI includes zero (−0.23 to +0.06). The intercept stays at +0.21. Because fouls are themselves referee calls, Model 2 may *under*-state any referee effect.
# - **Era effects:** the gap has narrowed by about 0.14 per decade, and is about 0.2 larger since 2023/24 (stricter cards for dissent and time-wasting). Neither was expected in advance, so treat them as observations, not tested hypotheses.
# - **A league-wide norm, not individuals:** of the 49 referees with ≥ 50 crowd matches, **94% booked away teams more** on average. After adjusting for era, 6 fall outside the 95% chance limits (≈ 2.5 expected) and **none** outside 99.8%. No individual is highlighted, because nothing here is strong enough to justify it.
#
# **Caveats.** The models explain little of the match-to-match variation (R² = 0.03 and 0.12): cards are noisy. Referees are not randomly assigned. Shots on target are a crude measure of dominance.

# %% [markdown]
# ---
# ### A4 · Did the 2023/24 rule changes leave a measurable mark? (RQ4)
# **Context (external):** from 2023/24, referees were told to add on more stoppage time and to clamp down on time-wasting and dissent (Section 9).
# **What the data can and cannot show:**
#
# | We want | Available? | What we use instead |
# |---|---|---|
# | Minutes of stoppage time | ✗ | — (not in either source) |
# | Goals scored in stoppage time, across seasons | ✗ | **Proxy:** first-half vs second-half goals (stoppage time is added to both halves) |
# | Goal minutes | 2025/26 only (openfootball) | Descriptive snapshot of one post-change season; no "before" to compare with |
# | Cards | ✓ | Yellow cards per match |
#
# **Design:** before = 2017/18, 2018/19, 2021/22, 2022/23 (crowd seasons; the COVID-affected 2019/20 and 2020/21 are left out). After = 2023/24–2025/26. Rate ratios come from Poisson regression with robust SEs. A **placebo comparison** asks how unusual a jump of this size is compared with every earlier 3-season window.

# %%
A4 = M.copy()
A4["ht_goals"] = A4.HTHG + A4.HTAG
A4["h2_goals"] = A4.total_goals - A4.ht_goals
A4["yellows"] = A4.HY + A4.AY
s4 = A4.groupby("start_year").agg(goals=("total_goals", "mean"), h1=("ht_goals", "mean"), h2=("h2_goals", "mean"),
                                  yellows=("yellows", "mean"))
s4.loc[s4.index < 1995, ["h1", "h2"]] = np.nan; s4.loc[s4.index < 2000, "yellows"] = np.nan
ci4 = A4.groupby("start_year").total_goals.apply(lambda x: boot_mean_ci(x.values, B=2000))
s4["lo"], s4["hi"] = [c[0] for c in ci4], [c[1] for c in ci4]

before, after = [2017, 2018, 2021, 2022], [2023, 2024, 2025]
W = A4[A4.start_year.isin(before + after)].copy(); W["after"] = W.start_year.isin(after).astype(int)
rr_rows = []
for col, label in [("total_goals", "Goals per match"), ("ht_goals", "First-half goals"), ("h2_goals", "Second-half goals"),
                   ("yellows", "Yellow cards per match")]:
    g = smf.glm(f"{col} ~ after", data=W, family=sm.families.Poisson()).fit(cov_type="HC0")
    lo, hi = np.exp(g.conf_int().loc["after"])
    rr_rows.append({"measure": label, "before": W.loc[W.after == 0, col].mean(), "after": W.loc[W.after == 1, col].mean(),
                    "rate_ratio": np.exp(g.params["after"]), "ci_low": lo, "ci_high": hi, "p": g.pvalues["after"]})
sh_b = W.loc[W.after == 0, "h2_goals"].sum() / W.loc[W.after == 0, "total_goals"].sum()
sh_a = W.loc[W.after == 1, "h2_goals"].sum() / W.loc[W.after == 1, "total_goals"].sum()
def share_diff(B=3000):
    b, a = W[W.after == 0], W[W.after == 1]; out = []
    for _ in range(B):
        bi, ai = RNG.integers(0, len(b), len(b)), RNG.integers(0, len(a), len(a))
        out.append(a.h2_goals.values[ai].sum() / a.total_goals.values[ai].sum() - b.h2_goals.values[bi].sum() / b.total_goals.values[bi].sum())
    return np.percentile(out, [2.5, 97.5])
lo, hi = share_diff()
a4 = pd.DataFrame(rr_rows)
save_table(a4.round(4), "tab09_rule_change_rate_ratios")
print(f"Second-half share of goals: before {sh_b:.1%}, after {sh_a:.1%}; difference {sh_a - sh_b:+.1%} (95% CI {lo:+.1%} to {hi:+.1%})")

# Placebo: every 3-season window vs the 4 seasons before it (COVID seasons skipped in both)
season_mean = A4.groupby("start_year").total_goals.mean()
usable = [y for y in season_mean.index if y not in (2019, 2020)]
placebo = []
for t in usable:
    post = [y for y in usable if y >= t][:3]; pre = [y for y in usable if y < t][-4:]
    if len(post) == 3 and len(pre) == 4:
        placebo.append({"window_start": t, "change": season_mean[post].mean() / season_mean[pre].mean() - 1})
placebo = pd.DataFrame(placebo)
rank = (placebo.change >= placebo.loc[placebo.window_start == 2023, "change"].iloc[0]).sum()
print(f"Placebo: the 2023/24–2025/26 change ranks #{rank} of {len(placebo)} possible 3-season windows")
a4.round(3)

# %%
fig, axes = plt.subplots(1, 3, figsize=(13, 4.2))
ax = axes[0]
ax.fill_between(s4.index, s4.lo, s4.hi, color=THIRD, alpha=0.2, lw=0); ax.plot(s4.index, s4.goals, color=THIRD, marker="o", ms=3.5)
ax.axvline(2022.5, color=INK2, ls=":", lw=1); ax.axvspan(2019.5, 2020.5, color=NEUTRAL, alpha=0.2, lw=0)
ax.text(2022.3, ax.get_ylim()[1], "2023/24 →", ha="right", va="top", fontsize=8, color=INK2)
ax.set_title("A4 · Goals per match"); season_ticks(ax, list(s4.index), 8)
ax = axes[1]
ax.plot(s4.index, s4.h1, color=INK2, label="First half"); ax.plot(s4.index, s4.h2, color=THIRD, label="Second half")
ax.axvline(2022.5, color=INK2, ls=":", lw=1); ax.legend(); ax.set_title("A4 · Goals per match by half"); season_ticks(ax, list(s4.index), 8)
ax = axes[2]
ax.bar(placebo.window_start, placebo.change * 100, color=np.where(placebo.window_start == 2023, THIRD, GRID),
       width=0.8, edgecolor=np.where(placebo.window_start == 2023, THIRD, NEUTRAL))
ax.axhline(0, color=INK, lw=0.8); ax.set_ylabel("% change vs previous 4 seasons")
ax.set_title("A4 · Placebo: 3-season goal changes"); ax.set_xlabel("window start")
fig.tight_layout(); save_fig(fig, "fig06_rule_change_goals")

# %% [markdown]
# **Supplement: goal minutes in 2025/26 (openfootball).** This is the only season with goal minutes. First the totals are checked against Football-Data, match by match. The snapshot then describes *when* goals fell in one post-change season. Without a pre-change season in the same source, it can't measure the effect of the change.

# %%
full = json.loads((RAW / "openfootball" / "en1-full_2025-26.json").read_text(encoding="utf-8"))["matches"]
goal_rows, per_match = [], []
for m in full:
    h, a = OF_TO_FD.get(m["team1"]), OF_TO_FD.get(m["team2"])
    g1, g2 = m.get("goals1", []), m.get("goals2", [])
    per_match.append({"HomeTeam": h, "AwayTeam": a, "of_home_goals": len(g1), "of_away_goals": len(g2)})
    for g in g1 + g2:
        base, _, extra = str(g["minute"]).partition("+")
        goal_rows.append({"minute": int(base), "added": int(extra) if extra else 0})
pm = pd.DataFrame(per_match).merge(M[M.start_year == 2025][["HomeTeam", "AwayTeam", "FTHG", "FTAG"]], on=["HomeTeam", "AwayTeam"], how="outer")
goal_list_match = ((pm.of_home_goals == pm.FTHG) & (pm.of_away_goals == pm.FTAG))
unmapped_full = sorted({m["team1"] for m in full if m["team1"] not in OF_TO_FD} | {m["team2"] for m in full if m["team2"] not in OF_TO_FD})
print(f"Unmapped names in goal-minute file: {unmapped_full or 'none'}")
print(f"Goal-list check: {int(goal_list_match.sum())}/{len(pm)} matches have goal lists matching the Football-Data score "
      f"({sum(len(m.get('goals1', [])) + len(m.get('goals2', [])) for m in full)} goals listed; "
      f"{int(M.loc[M.start_year == 2025, 'total_goals'].sum())} in Football-Data)")
G = pd.DataFrame(goal_rows)
G["period"] = np.select([(G.minute <= 45) & (G.added == 0), (G.minute == 45) & (G.added > 0),
                         (G.minute <= 90) & (G.added == 0), (G.minute == 90) & (G.added > 0)],
                        ["1–45", "45+ (1st-half stoppage)", "46–90", "90+ (2nd-half stoppage)"], "other")
period_tab = G.period.value_counts().reindex(["1–45", "45+ (1st-half stoppage)", "46–90", "90+ (2nd-half stoppage)", "other"]).fillna(0).astype(int)
period_tab = period_tab.to_frame("goals").assign(share=lambda d: d.goals / d.goals.sum())
save_table(period_tab.reset_index(names="period").round(4), "tab10_goal_timing_2025_26")
labels7, counts7, colors7 = [], [], []
for half, (start, stop) in enumerate([(1, 45), (46, 90)]):
    for lo_ in range(start, stop + 1, 5):
        hi_ = lo_ + 4
        labels7.append(f"{lo_}–{hi_}"); counts7.append(int(((G.added == 0) & G.minute.between(lo_, hi_)).sum())); colors7.append(NEUTRAL)
    labels7.append("45+" if half == 0 else "90+")
    counts7.append(int(((G.added > 0) & (G.minute == (45 if half == 0 else 90))).sum())); colors7.append(THIRD)
assert sum(counts7) == len(G), "every goal must fall in exactly one bin"
fig, ax = plt.subplots(figsize=(11, 3.8))
ax.bar(range(len(labels7)), counts7, color=colors7, width=0.8)
for i, (lab, n) in enumerate(zip(labels7, counts7)):
    if lab.endswith("+"):
        ax.text(i, n + 1.5, f"{n}", ha="center", fontsize=8.5, color=INK2)
ax.set_xticks(range(len(labels7))); ax.set_xticklabels(labels7, rotation=45, ha="right", fontsize=8)
ax.set_xlabel("minute of goal (5-minute bins; aqua = stoppage time)"); ax.set_ylabel("goals"); ax.grid(axis="x", visible=False)
ax.set_title("A4 · When goals were scored, 2025/26 (one season, descriptive only)")
save_fig(fig, "fig07_goal_minutes_2025_26", source="Data: openfootball (CC0), checked against Football-Data.co.uk")
period_tab.round(3)

# %% [markdown]
# **Interpretation (A4).**
# - **Goals rose:** 2.79 → 2.99 per match after 2023/24 (rate ratio 1.07, 95% CI 1.02–1.12). The rise is clearer in the second half (RR 1.09, CI 1.03–1.15) than the first (RR 1.05, CI 0.98–1.12).
# - **But not clearly *toward* the second half:** the second-half share of goals went from 55.5% to 56.3% (+0.8 points, CI −1.2 to +3.0). If extra stoppage time mainly produced late goals, a clear shift would be expected here, and the data don't show one.
# - **Not unprecedented:** the placebo comparison ranks the post-2023 rise **5th of 25** three-season windows. The window starting 2009/10 rose more (+11%).
# - **Cards rose most:** yellow cards went from 3.31 to 3.99 per match (RR 1.21, CI 1.16–1.26). This is the largest and clearest change, and it fits the same season's crackdown on dissent and time-wasting.
# - **2025/26 snapshot (openfootball, checked match-by-match against Football-Data):** **14.1% of goals came in stoppage time** (4.1% first half, 10.0% second half). With no earlier season in the same source, this is a description, not a before/after test.
#
# **Bottom line for RQ4:** the data support "more goals and many more cards after 2023/24". They do **not** isolate the added-time directive as the cause, and the one timing measure available across seasons (second-half share) shows no clear shift.

# %% [markdown]
# ---
# ### A5 · Do goals follow a Poisson distribution? (supporting RQ1)
# If goals are rare, roughly independent events, home and away goals should each look Poisson-distributed. That is the standard assumption behind many football models, and the two means directly measure home advantage in scoring.
# **Method:** observed vs expected frequencies, a χ² goodness-of-fit test (1 degree of freedom lost for the estimated mean), a dispersion index (variance ÷ mean; = 1 for Poisson), and the home–away goal correlation. With 12,704 matches even tiny deviations come out "significant", so **effect sizes matter more than p-values here.**

# %%
from scipy.stats import poisson
a5_rows, fig_data = [], {}
for side, col in [("Home", "FTHG"), ("Away", "FTAG")]:
    x = M[col].astype(int).values; lam = x.mean(); n = len(x)
    ks = list(range(6))
    obs = [int((x == k).sum()) for k in ks] + [int((x >= 6).sum())]
    exp = [n * poisson.pmf(k, lam) for k in ks] + [n * poisson.sf(5, lam)]
    chi2 = sum((o - e) ** 2 / e for o, e in zip(obs, exp)); dof = len(obs) - 2
    disp = x.var(ddof=1) / lam
    idx = RNG.integers(0, n, (2000, n)); bd = x[idx].var(axis=1, ddof=1) / x[idx].mean(axis=1)
    a5_rows.append({"side": side, "mean_goals": lam, "dispersion": disp, "disp_ci_low": np.percentile(bd, 2.5),
                    "disp_ci_high": np.percentile(bd, 97.5), "chi2": chi2, "dof": dof, "p": stats.chi2.sf(chi2, dof),
                    "max_abs_share_diff": max(abs(o - e) / n for o, e in zip(obs, exp))})
    fig_data[side] = (obs, exp)
r, p = stats.pearsonr(M.FTHG, M.FTAG)
a5 = pd.DataFrame(a5_rows)
save_table(a5.round(4), "tab11_goal_distribution")

fig, axes = plt.subplots(1, 2, figsize=(11, 3.8), sharey=True)
labels = [str(k) for k in range(6)] + ["6+"]
for ax, (side, colr) in zip(axes, [("Home", HOME), ("Away", AWAY)]):
    obs, exp = fig_data[side]; n = sum(obs)
    ax.bar(range(7), np.array(obs) / n * 100, color=colr, width=0.7, label="Observed")
    ax.plot(range(7), np.array(exp) / n * 100, "o", color=INK, ms=6, label="Poisson expected")
    ax.set_xticks(range(7)); ax.set_xticklabels(labels); ax.set_xlabel(f"{side.lower()} goals in a match")
    ax.set_title(f"A5 · {side} goals (mean {a5.loc[a5.side == side, 'mean_goals'].iloc[0]:.2f})"); ax.legend()
axes[0].set_ylabel("% of matches"); fig.tight_layout(); save_fig(fig, "fig08_goal_distribution")
print(f"Home/away goal correlation r = {r:.3f} (p = {p:.3g}); home scores {a5.mean_goals[0] / a5.mean_goals[1]:.2f}× as many goals as away")
a5.round(3)

# %% [markdown]
# **Interpretation (A5).**
# - Home sides average **1.53 goals per match, away sides 1.17**, so home teams score **1.31× as many**. This is a second measure of home advantage that doesn't depend on any model.
# - The Poisson model fits well in practical terms: no goal count's observed share differs from the expected share by more than **2.2 percentage points**. The χ² test still rejects it (p < 0.001), as expected with 12,704 matches.
# - There is **slight over-dispersion** (variance/mean = 1.11 home, 1.13 away; CIs exclude 1), partly from pooling eras with different scoring levels. Home and away goals are almost uncorrelated (r = −0.06).
#
# **Use:** Poisson is a reasonable working model for later modelling, provided the slight over-dispersion is acknowledged.

# %% [markdown]
# ---
# ### A6 · How often is the half-time result overturned? (supporting RQ1)
# **Window:** 1995/96–2025/26 (half-time scores exist). **Questions:** how stable is a half-time lead, and are *home* teams more likely than away teams to come back from behind?

# %%
A6 = M[M.start_year >= 1995].copy()
order = ["H", "D", "A"]; names = {"H": "Home ahead", "D": "Level", "A": "Away ahead"}
tm = pd.crosstab(A6.HTR, A6.FTR).reindex(index=order, columns=order)
tm_pct = tm.div(tm.sum(axis=1), axis=0)

comeback = []
for who, trail, avoid_loss, win in [("Home", "A", lambda d: d.FTR != "A", lambda d: d.FTR == "H"),
                                    ("Away", "H", lambda d: d.FTR != "H", lambda d: d.FTR == "A")]:
    d = A6[A6.HTR == trail]; n = len(d)
    for outcome, fn in [("avoided defeat", avoid_loss), ("won", win)]:
        k = int(fn(d).sum()); lo, hi = wilson(k, n)
        comeback.append({"team trailing at half-time": who, "outcome": outcome, "rate": k / n, "ci_low": lo, "ci_high": hi, "n": n})
cb = pd.DataFrame(comeback)
save_table(tm_pct.round(4).reset_index(), "tab12_ht_ft_transitions"); save_table(cb.round(4), "tab13_comebacks")

fig, axes = plt.subplots(1, 2, figsize=(12, 4.2), gridspec_kw={"width_ratios": [1, 1.1]})
ax = axes[0]
ax.imshow(tm_pct.values, cmap="Blues", vmin=0, vmax=1); ax.grid(False)
for i in range(3):
    for j in range(3):
        v = tm_pct.values[i, j]
        ax.text(j, i, f"{v:.0%}\n(n={tm.values[i, j]:,})", ha="center", va="center", fontsize=9, color="white" if v > 0.55 else INK)
ax.set_xticks(range(3)); ax.set_xticklabels(["Home win", "Draw", "Away win"]); ax.set_yticks(range(3))
ax.set_yticklabels([names[o] for o in order]); ax.set_xlabel("full-time result"); ax.set_ylabel("half-time state")
ax.set_title("A6 · Half-time → full-time (row %)")
ax = axes[1]
for i, outcome in enumerate(["avoided defeat", "won"]):
    for j, (who, colr) in enumerate([("Home", HOME), ("Away", AWAY)]):
        r_ = cb[(cb.outcome == outcome) & (cb["team trailing at half-time"] == who)].iloc[0]
        x = i + (j - 0.5) * 0.3
        ax.errorbar(x, r_.rate * 100, yerr=[[(r_.rate - r_.ci_low) * 100], [(r_.ci_high - r_.rate) * 100]], fmt="o",
                    color=colr, ms=8, capsize=0, label=f"{who} team trailing" if i == 0 else None)
        ax.text(x + 0.05, r_.rate * 100, f"{r_.rate:.1%}", fontsize=8.5, color=INK2, va="center")
ax.set_xticks([0, 1]); ax.set_xticklabels(["Avoided defeat", "Won"]); ax.set_ylabel("% of matches trailing at half-time")
ax.set_xlim(-0.5, 1.6); ax.set_title("A6 · Comebacks: home vs away (95% CI)"); ax.legend()
fig.tight_layout(); save_fig(fig, "fig09_ht_ft")
cb.round(3)

# %% [markdown]
# **Interpretation (A6).**
# - Half-time leads usually hold: a home lead ends in a home win **80.1%** of the time, an away lead in an away win **69.8%** of the time.
# - Level at half-time, the home side goes on to win 37.0% vs 25.6% for the away side.
# - **Comebacks favour the home side:** trailing at half-time, home teams avoid defeat **30.2%** of the time (95% CI 28.5–31.9%) against **19.9%** for away teams (18.7–21.2%). They win **10.2% vs 5.4%**.
#
# Home advantage keeps working *within* a match, not just in final results. (Caveat from above: the trailing teams differ in strength, so this is descriptive.)

# %% [markdown]
# ---
# ### A7 · Does shot dominance explain home advantage? (supporting RQ1)
# **Window:** 2000/01–2025/26, **excluding the 3 FD-16 rows** (9,877 matches).
# **Questions:** what share of shots does the home side take, and, when both sides have the **same number of shots on target**, does the home side still win more often?

# %%
A7 = M[(M.start_year >= 2000) & M.shots_valid].copy()
A7["sot_gap"] = (A7.HST - A7.AST).clip(-8, 8)
s7 = A7.groupby("start_year").agg(HS=("HS", "sum"), AS=("AS", "sum"), HST=("HST", "sum"), AST=("AST", "sum"),
                                  HG=("FTHG", "sum"), AG=("FTAG", "sum"))
s7["home_shot_share"], s7["home_sot_share"] = s7.HS / (s7.HS + s7.AS), s7.HST / (s7.HST + s7.AST)
conv = pd.DataFrame({"side": ["Home", "Away"],
                     "goals_per_shot": [A7.FTHG.sum() / A7.HS.sum(), A7.FTAG.sum() / A7.AS.sum()],
                     "goals_per_shot_on_target": [A7.FTHG.sum() / A7.HST.sum(), A7.FTAG.sum() / A7.AST.sum()],
                     "on_target_rate": [A7.HST.sum() / A7.HS.sum(), A7.AST.sum() / A7.AS.sum()]})
by_gap = []
for gval, d in A7.groupby("sot_gap"):
    n = len(d)
    for res, lab in [("H", "home win"), ("A", "away win")]:
        k = int((d.FTR == res).sum()); lo, hi = wilson(k, n)
        by_gap.append({"sot_gap": gval, "result": lab, "rate": k / n, "ci_low": lo, "ci_high": hi, "n": n})
bg = pd.DataFrame(by_gap)
save_table(s7.reset_index().round(4), "tab14_shots_by_season"); save_table(bg.round(4), "tab15_result_by_sot_gap")

fig, axes = plt.subplots(1, 2, figsize=(12, 4.2))
ax = axes[0]
ax.plot(s7.index, s7.home_shot_share * 100, color=HOME, label="Shots"); ax.plot(s7.index, s7.home_sot_share * 100, color=HOME, ls="--", label="Shots on target")
ax.axhline(50, color=INK, lw=0.8); ax.axvspan(2019.5, 2020.5, color=NEUTRAL, alpha=0.2, lw=0)
ax.set_ylabel("home side's share (%)"); ax.set_title("A7 · Home share of shots"); ax.legend(); season_ticks(ax, list(s7.index), 5)
ax = axes[1]
for lab, colr in [("home win", HOME), ("away win", AWAY)]:
    d = bg[bg.result == lab]
    ax.fill_between(d.sot_gap, d.ci_low * 100, d.ci_high * 100, color=colr, alpha=0.18, lw=0)
    ax.plot(d.sot_gap, d.rate * 100, color=colr, marker="o", ms=4, label=lab.capitalize())
ax.axvline(0, color=INK, lw=0.8)
ax.set_xlabel("shots on target: home − away (clipped at ±8)"); ax.set_ylabel("% of matches"); ax.legend()
ax.set_title("A7 · Result by shots-on-target difference")
fig.tight_layout(); save_fig(fig, "fig10_shots")
eq = bg[bg.sot_gap == 0].set_index("result")
print(f"Equal shots on target (n={int(eq.n.iloc[0]):,}): home win {eq.loc['home win', 'rate']:.1%} "
      f"[{eq.loc['home win', 'ci_low']:.1%}, {eq.loc['home win', 'ci_high']:.1%}] vs away win {eq.loc['away win', 'rate']:.1%} "
      f"[{eq.loc['away win', 'ci_low']:.1%}, {eq.loc['away win', 'ci_high']:.1%}]")
conv.round(3)

# %% [markdown]
# **Interpretation (A7).**
# - Home sides take **55.8% of shots** on average (range 53.0–57.7% by season). The two lowest seasons are 2020/21 (53.0%) and 2024/25 (53.1%), so the closed-doors dip is real but **not unique** on this measure.
# - **Finishing is almost identical:** 0.259 goals per shot on target at home vs 0.254 away. **Home advantage shows up mainly as creating more chances, not finishing them better.**
# - When both sides have the **same number of shots on target** (917 matches), the home side wins 35.6% and the away side 33.0%, and the CIs overlap. In this crude view, little home edge is left once chance creation is equal.
#
# **Caveat:** goals are a subset of shots on target, so this comparison is partly mechanical. Shot quality (where, how) isn't in the data.

# %% [markdown]
# ---
# ### A8 · Are corners a sign of dominance or a myth? (supporting)
# **Window:** 2000/01–2025/26 (corners are valid in all rows, so nothing is excluded here).
# **Comparison:** how often does the team with **more corners** win, compared with the team with **more shots on target** (that comparison excludes the FD-16 rows)?

# %%
A8 = M[M.start_year >= 2000].copy()
A8["corner_gap"] = A8.HC - A8.AC
rho_c, p_c = stats.spearmanr(A8.corner_gap, A8.goal_gap)
A8v = A8[A8.shots_valid]; rho_s, p_s = stats.spearmanr(A8v.HST - A8v.AST, A8v.goal_gap)
def leader_outcome(df, gap):
    d = df[gap != 0]; lead_home = gap[gap != 0] > 0
    won = np.where(lead_home, d.FTR == "H", d.FTR == "A"); lost = np.where(lead_home, d.FTR == "A", d.FTR == "H")
    n = len(d); out = {}
    for lab, arr in [("won", won), ("drew", ~won & ~lost), ("lost", lost)]:
        k = int(arr.sum()); lo, hi = wilson(k, n); out[lab] = (k / n, lo, hi)
    return out, n
oc, n_c = leader_outcome(A8, A8.corner_gap); os_, n_s = leader_outcome(A8v, A8v.HST - A8v.AST)
a8 = pd.DataFrame([{"leader in": "Corners", "matches": n_c, **{k: v[0] for k, v in oc.items()}, "spearman_vs_goal_diff": rho_c},
                   {"leader in": "Shots on target", "matches": n_s, **{k: v[0] for k, v in os_.items()}, "spearman_vs_goal_diff": rho_s}])
save_table(a8.round(4), "tab16_corners_vs_sot")

fig, ax = plt.subplots(figsize=(8.5, 3.6))
for i, (lab, res) in enumerate([("Corners", oc), ("Shots on target", os_)]):
    left = 0
    for k, colr in [("won", THIRD), ("drew", NEUTRAL), ("lost", INK2)]:
        w = res[k][0] * 100
        ax.barh(i, w, left=left, color=colr, edgecolor="white", lw=2, height=0.55, label=k.capitalize() if i == 0 else None)
        ax.text(left + w / 2, i, f"{w:.0f}%", ha="center", va="center", color="white", fontsize=9, fontweight="bold")
        left += w
ax.set_yticks([0, 1]); ax.set_yticklabels(["Team with more corners", "Team with more shots on target"])
ax.set_xlim(0, 100); ax.set_xlabel("% of matches (ties in the measure excluded)"); ax.grid(axis="y", visible=False)
ax.legend(ncol=3, loc="upper center", bbox_to_anchor=(0.5, -0.25)); ax.set_title("A8 · What happens to the team that 'dominates'?")
save_fig(fig, "fig11_corners")
a8.round(3)

# %% [markdown]
# **Interpretation (A8).**
# - The team with **more corners wins only 41.6%** of the time and loses 33.5%. The team with **more shots on target wins 58.0%** and loses 17.8%.
# - Rank correlation with goal difference: **0.08 for corners vs 0.51 for shots on target.**
# - **Corners are a weak sign of dominance.** A plausible explanation (not tested here, because the data has no game state) is that teams chasing a game pile up corners while the leading side defends.

# %% [markdown]
# ---
# ### A9 · Is the league becoming more unequal, and who benefits most from playing at home?
# League tables are rebuilt from results (on-pitch points; administrative point deductions are not in the data). **Sanity checks against well-known facts:** Arsenal unbeaten in 2003/04, Leicester champions in 2015/16, Manchester City on 100 points in 2017/18.
# **Measures:** spread of points per game across teams (standard deviation; uses PPG so the 42-game seasons compare fairly), the champion's points per game, and each team-season's own home edge (home PPG − away PPG) against its overall strength.

# %%
long = pd.concat([
    M.assign(team=M.HomeTeam, gf=M.FTHG, ga=M.FTAG, pts=M.home_pts, venue="home")[["start_year", "team", "gf", "ga", "pts", "venue"]],
    M.assign(team=M.AwayTeam, gf=M.FTAG, ga=M.FTHG, pts=M.away_pts, venue="away")[["start_year", "team", "gf", "ga", "pts", "venue"]]])
table = long.groupby(["start_year", "team"]).agg(P=("pts", "size"), W=("pts", lambda x: (x == 3).sum()), D=("pts", lambda x: (x == 1).sum()),
                                                 L=("pts", lambda x: (x == 0).sum()), GF=("gf", "sum"), GA=("ga", "sum"), Pts=("pts", "sum")).reset_index()
venue = long.pivot_table(index=["start_year", "team"], columns="venue", values="pts", aggfunc="mean").reset_index()
table = table.merge(venue, on=["start_year", "team"]).rename(columns={"home": "home_ppg", "away": "away_ppg"})
table["GD"], table["PPG"], table["home_edge"] = table.GF - table.GA, table.Pts / table.P, table.home_ppg - table.away_ppg
table = table.sort_values(["start_year", "Pts", "GD", "GF"], ascending=[True, False, False, False])
table["pos"] = table.groupby("start_year").cumcount() + 1

champs = table[table.pos == 1].set_index("start_year")
sanity = pd.DataFrame([
    ["Arsenal 2003/04 unbeaten", int(table[(table.start_year == 2003) & (table.team == "Arsenal")].L.iloc[0]) == 0],
    ["Leicester champions 2015/16", champs.loc[2015, "team"] == "Leicester"],
    ["Man City 100 points 2017/18", int(table[(table.start_year == 2017) & (table.team == "Man City")].Pts.iloc[0]) == 100],
], columns=["check", "passed"])
print(sanity.to_string(index=False))

bal = table.groupby("start_year").agg(ppg_sd=("PPG", "std"), champion_ppg=("PPG", "max"))
second = table[table.pos == 2].set_index("start_year")
bal["title_margin_pts"] = champs.Pts - second.Pts
bal_trend = smf.ols("ppg_sd ~ t", data=bal.assign(t=(bal.index - 2009) / 10)).fit(cov_type="HC3")
r_edge, p_edge = stats.pearsonr(table.PPG, table.home_edge)
save_table(table.assign(season=table.start_year.map(season_label)).round(4), "tab17_rebuilt_league_tables")
save_table(bal.reset_index().round(4), "tab18_competitive_balance")

fig, axes = plt.subplots(1, 2, figsize=(12, 4.3))
ax = axes[0]
ax.plot(bal.index, bal.ppg_sd, color=THIRD, marker="o", ms=3.5, label="Spread of points per game (SD)")
ax.plot(bal.index, bal_trend.params["Intercept"] + bal_trend.params["t"] * (bal.index - 2009) / 10, color=INK2, ls="--", lw=1.5, label="Linear trend")
ax.set_title("A9 · Competitive balance (higher = more unequal)"); ax.legend(); season_ticks(ax, list(bal.index), 6)
ax = axes[1]
ax.scatter(table.PPG, table.home_edge, s=10, color=NEUTRAL, alpha=0.5, lw=0)
bins9 = pd.cut(table.PPG, bins=np.arange(0.2, 3.01, 0.4))
bm = table.groupby(bins9, observed=True).home_edge.agg(["mean", "count", "std"])
print("Binned home edge (team-seasons per bin):", bm["count"].to_dict())
bm = bm[bm["count"] >= 10]           # bins with fewer than 10 team-seasons are too noisy to plot
mid = [b.mid for b in bm.index]
ax.errorbar(mid, bm["mean"], yerr=1.96 * bm["std"] / np.sqrt(bm["count"]), fmt="o-", color=HOME, ms=6, capsize=0, label="Binned mean ± 95% CI (bins with ≥10 team-seasons)")
ax.axhline(0, color=INK, lw=0.8); ax.set_xlabel("team's points per game that season"); ax.set_ylabel("home PPG − away PPG")
ax.set_title("A9 · Home edge vs team strength"); ax.legend()
fig.tight_layout(); save_fig(fig, "fig12_competitive_balance")
print(f"PPG spread trend: {bal_trend.params['t']:+.3f} per decade (95% CI {bal_trend.conf_int().loc['t', 0]:+.3f} to {bal_trend.conf_int().loc['t', 1]:+.3f})")
print(f"Correlation between team strength (PPG) and home edge: r = {r_edge:.3f} (p = {p_edge:.3g}), n = {len(table)} team-seasons")
bal.tail(6).round(3)

# %% [markdown]
# **Interpretation (A9).**
# - **Sanity checks pass:** the rebuilt tables reproduce Arsenal's unbeaten 2003/04, Leicester's 2015/16 title and Manchester City's 100 points in 2017/18.
# - **The league has become less equal:** the spread of points per game rose by +0.042 per decade (95% CI +0.025 to +0.060), from 0.37 in 1993/94 to a peak around 0.55 in 2018/19. It was 0.42 in 2025/26.
# - **Home advantage barely depends on team strength:** there's no clear linear link (r = 0.07, p = 0.06, 664 team-seasons). Across the 619 team-seasons between 0.6 and 2.2 points per game, the binned home edge stays between **0.44 and 0.57**. Only the extremes look different: the 12 weakest team-seasons average 0.15, and the strongest bins are small with wide intervals. Read it as a broadly constant bonus for most teams; the extremes are too small to conclude anything about.

