# Experimental L9 position model, not a promotion
256 completed L8/L7 games, 128 paired starts on train/reg9-new. AM wins:
26. Use 12338 nonterminal phase-entry samples from round 2.
No actor-version features or dice. CSV columns: paired ID, AM won, then
the 15 numeric features in g9-features.ts.txt. Four folds grouped by paired
ID modulo 4. Brier loss 0.084195, constant train prevalence
0.112920. Correlated phase rows are not independent games.
This assesses prediction not winning strength; new seeds still required.
Full fitted coefficients (ridge 48 except .01 intercept):
[0.0704419, -0.0805461, 0.6783223, 0.105415, -0.3314225, 0.2074349, 0.634929, 0.1640114, -0.2115096, -0.2714901, 0.2859375, 0.0477583, -0.0641219, 0.0900627, 0.2208382]
