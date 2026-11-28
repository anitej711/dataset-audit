# %% [markdown]
# ## 7. Conclusions
#
# ### Key findings (generated from the computed results)

# %%
cmp_ = a2.set_index("measure (home − away)")
rr = a4.set_index("measure")
key = pd.DataFrame([
    ["RQ1", "Home sides earn more points per match than away sides",
     f"{overall['home_ppg']:.2f} vs {overall['away_ppg']:.2f} pts; home win {overall['home_win']:.1%}", "Strong (12,704 matches)"],
    ["RQ1", "Home advantage has declined since 1993/94",
     f"{slope:+.3f} pts per decade (95% CI {slo:+.3f} to {shi:+.3f})", "Moderate (trend, not cause)"],
    ["RQ2", "Without crowds, home advantage in points vanished",
     f"gap {cmp_.loc['Points', 'crowds']:+.2f} → {cmp_.loc['Points', 'closed']:+.2f}; Holm p = {cmp_.loc['Points', 'p_holm']:.3f}", "Moderate (one natural experiment)"],
    ["RQ2", "Without crowds, the home-friendly foul gap reversed",
     f"{cmp_.loc['Fouls committed', 'crowds']:+.2f} → {cmp_.loc['Fouls committed', 'closed']:+.2f}; Holm p = {cmp_.loc['Fouls committed', 'p_holm']:.3f}", "Moderate"],
    ["RQ2", "Without crowds, the yellow-card gap closed",
     f"{cmp_.loc['Yellow cards', 'crowds']:+.2f} → {cmp_.loc['Yellow cards', 'closed']:+.2f}; Holm p = {cmp_.loc['Yellow cards', 'p_holm']:.2f}", "Weak (not significant after correction)"],
    ["RQ3", "Away teams get more yellow cards, beyond dominance",
     f"+{m1.params['Intercept']:.2f} per match at equal shots on target (CI {m1.conf_int().loc['Intercept', 0]:+.2f} to {m1.conf_int().loc['Intercept', 1]:+.2f})", "Strong (associational)"],
    ["RQ3", "The away card penalty is league-wide, not a few referees",
     f"{(refs.raw_gap > 0).mean():.0%} of {len(refs)} referees; {int(refs.outside998.sum())} outside 99.8% limits", "Moderate"],
    ["RQ4", "Goals rose after 2023/24, but not unusually",
     f"RR {rr.loc['Goals per match', 'rate_ratio']:.2f} (CI {rr.loc['Goals per match', 'ci_low']:.2f}–{rr.loc['Goals per match', 'ci_high']:.2f}); placebo rank {rank}/{len(placebo)}", "Moderate (cause not isolated)"],
    ["RQ4", "Goals did not clearly shift toward the second half",
     f"2nd-half share {sh_b:.1%} → {sh_a:.1%}", "Weak (proxy only)"],
    ["RQ4", "Yellow cards rose sharply after 2023/24",
     f"RR {rr.loc['Yellow cards per match', 'rate_ratio']:.2f} (CI {rr.loc['Yellow cards per match', 'ci_low']:.2f}–{rr.loc['Yellow cards per match', 'ci_high']:.2f})", "Strong (as a change)"],
    ["Support", "Home advantage = more chances, not better finishing",
     f"home shot share {s7.home_shot_share.mean():.1%}; goals/SOT {conv.goals_per_shot_on_target[0]:.3f} vs {conv.goals_per_shot_on_target[1]:.3f}", "Moderate"],
    ["Support", "Corners are a weak sign of dominance",
     f"corner leader wins {a8.won[0]:.1%} vs SOT leader {a8.won[1]:.1%}", "Strong (descriptive)"],
    ["Support", "A model trained with crowds misjudged the closed-doors season",
     f"predicted {season_cal.loc[2020, 'predicted_home_win']:.1%} home wins, actual {season_cal.loc[2020, 'actual_home_win']:.1%}", "Moderate"],
], columns=["RQ", "Finding", "Evidence", "Strength"])
save_table(key, "tab21_key_findings")
key

# %% [markdown]
# ### Answers to the research questions
#
# **RQ1: How large is home advantage, and has it changed?** Large and persistent. Since 1993/94, playing at home has been worth about **half a point per match**. It also shows up as more goals (1.31×), more shots (≈ 56%), more comebacks, and a broadly constant bonus for most teams regardless of strength. It has **narrowed slowly** over three decades.
#
# **RQ2: What changed without crowds?** In June 2020 – May 2021, **home advantage in points disappeared**, the home shot advantage halved, and the foul gap that normally favours home teams reversed. The card gap moved the same way but is not significant after correction. This matches published multi-league studies, but other changes at the same time mean it **can't be read as proof that crowds cause home advantage.**
#
# **RQ3: Do referees discipline away teams more?** Yes, as an association. Away teams are booked about **0.25 more times per match even at equal shots on target**, and about **18% more often per foul**. That gap is spread across almost every referee. It was about two-thirds smaller without crowds, and most of that change runs through foul calls. Since fouls and cards are both referee decisions, the data can't separate "referee bias" from "behaviour the referee saw".
#
# **RQ4: Did the 2023/24 rule changes leave a mark?** **Cards clearly rose (+21%). Goals rose (+7%), but by an amount seen before**, and the share of goals in the second half barely moved. Without stoppage-time minutes across seasons, the data **can't isolate the added-time directive**. The 2025/26 snapshot (14% of goals in stoppage time) is descriptive only.
#
# ### Limitations
# - **Observational data:** natural experiments make causes more plausible, not certain.
# - **Team-level data only:** no possession, xG history, line-ups, injuries or attendance.
# - **Fouls and cards** are referee outputs, which limits any "bias" analysis.
# - **Only one closed-doors season**, so confidence intervals are wide.
# - **Proxies** for timing (second-half goals) and dominance (shots on target).
#
# ### Possible extensions
# - Repeat A2/A3 for the Championship and other leagues (Football-Data covers them), to test whether the findings generalise.
# - Add attendance data to replace the date-based crowd definition.
# - Use a dominance measure that isn't a referee decision (e.g. possession, if a free source becomes available).

# %% [markdown]
# ## 8. Exports for the report
# Every figure is saved as a 300-dpi PNG and every table as CSV. A captions file is generated so figures can go straight into the report with consistent numbering. Everything is zipped into `outputs.zip`.

# %%
captions = {
    "fig01_data_availability": "Which fields exist in which seasons; each analysis uses only seasons where its fields exist.",
    "fig02_home_advantage_trend": "Result shares and the home points gap per season, 1993/94–2025/26, with 95% bootstrap CIs and a linear trend.",
    "fig03_crowds_vs_closed": "Home − away gaps per match with crowds (2017/18–2022/23) vs closed doors (Jun 2020 – May 2021), 95% CIs.",
    "fig04_cards_fouls_trend": "Away − home yellow-card and foul gaps by season, and yellow cards per foul for each side, 2000/01–2025/26.",
    "fig05_referee_funnel": "Season-adjusted away − home yellow-card gap per referee (≥50 crowd matches) against chance limits.",
    "fig06_rule_change_goals": "Goals per match, goals by half, and a placebo comparison of 3-season changes around the 2023/24 rule changes.",
    "fig07_goal_minutes_2025_26": "When goals were scored in 2025/26 (openfootball goal minutes, checked against Football-Data).",
    "fig08_goal_distribution": "Observed home and away goal counts vs Poisson expectation, 1993/94–2025/26.",
    "fig09_ht_ft": "Half-time → full-time transitions and comeback rates for home vs away teams trailing at half-time, 1995/96–2025/26.",
    "fig10_shots": "Home share of shots by season, and result rates by shots-on-target difference (FD-16 rows excluded).",
    "fig11_corners": "Outcomes for the team with more corners vs the team with more shots on target.",
    "fig12_competitive_balance": "Spread of points per game by season, and each team-season's home edge vs its strength.",
    "fig13_prediction": "Calibration of the Elo + form model vs the market, and predicted vs actual home-win rate by test season.",
}
cap = pd.DataFrame([{"figure_no": i + 1, "file": f"{k}.png", "caption": v} for i, (k, v) in enumerate(captions.items())])
missing = [k for k in captions if f"{k}.png" not in FIGURES]
assert not missing, f"figures not produced: {missing}"
save_table(cap, "figure_captions")

with zipfile.ZipFile("outputs.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for p in sorted(OUT.rglob("*")):
        if p.is_file():
            z.write(p, p.relative_to(OUT.parent))
print(f"{len(FIGURES)} figures and {len(TABLES)} tables written to {OUT}/ and zipped into outputs.zip")
try:
    from google.colab import files  # only exists on Colab
    files.download("outputs.zip")
except ImportError:
    print("Not running on Colab: find outputs.zip next to this notebook.")
cap

# %% [markdown]
# ## 9. References and attribution
#
# **Data**
# - Football-Data.co.uk. *England football results and betting odds*, Premier League files 1993/94–2026/27. https://www.football-data.co.uk/englandm.php ; field key: https://www.football-data.co.uk/notes.txt
# - openfootball. *football.json*, English Premier League 2010/11–2026/27, CC0 1.0. https://github.com/openfootball/football.json
#
# **Literature used for context and comparison**
# - McCarrick, D., Bilalic, M., Neave, N. & Wolfson, S. (2021). *Home advantage during the COVID-19 pandemic: Analyses of European football leagues.* Psychology of Sport and Exercise (September 2021). Summary: https://www.leeds.ac.uk/news/article/4894/how_empty_stadiums_affected_football_during_pandemic
# - Reade, J. J., Schreyer, D. & Singleton, C. *Eliminating supportive crowds reduces referee bias.* Economic Inquiry. DOI: 10.1111/ecin.13063
#
# **Facts used to define periods**
# - Fans returning (up to 2,000 in tier-2 areas) from 2 December 2020, and up to 10,000 for the final two rounds (18–19 and 23 May 2021): NBC Sports, https://www.nbcsports.com/soccer/news/premier-league-fans-return-details and https://www.nbcsports.com/soccer/news/premier-league-fans-return-stadiums
# - Restart on 17 June 2020 after the suspension: confirmed in the data itself (last pre-suspension match 9 March 2020, first restart match 17 June 2020).
# - 2023/24 stoppage-time directive and its effect on match length: Premier League, https://www.premierleague.com/news/3978045 ; BBC via Yahoo Sport, https://www.yahoo.com/sports/why-many-goals-seasons-premier-221407094.html
#
# ---
# _Notebook run at the time printed in Section 2. Every number in the text comes from the outputs above; where text and output ever differ (e.g. after Football-Data corrects a past file), the output is authoritative._
