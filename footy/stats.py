"""Small statistics helpers. Every random function takes an explicit numpy Generator."""
import numpy as np
from statsmodels.stats.proportion import proportion_confint


def boot_mean_ci(x, rng: np.random.Generator, B: int = 4000) -> tuple[float, float]:
    """95% percentile-bootstrap CI for the mean, resampling observations."""
    x = np.asarray(x, dtype=float)
    x = x[~np.isnan(x)]
    if len(x) == 0:
        return (np.nan, np.nan)
    means = x[rng.integers(0, len(x), (B, len(x)))].mean(axis=1)
    lo, hi = np.percentile(means, [2.5, 97.5])
    return float(lo), float(hi)


def boot_diff_ci(a, b, rng: np.random.Generator, B: int = 4000) -> tuple[float, float]:
    """95% bootstrap CI for mean(a) - mean(b), groups resampled independently."""
    a = np.asarray(a, float); b = np.asarray(b, float)
    a, b = a[~np.isnan(a)], b[~np.isnan(b)]
    d = a[rng.integers(0, len(a), (B, len(a)))].mean(1) - b[rng.integers(0, len(b), (B, len(b)))].mean(1)
    lo, hi = np.percentile(d, [2.5, 97.5])
    return float(lo), float(hi)


def wilson(k, n) -> tuple:
    """Wilson 95% interval for a proportion k/n (works on scalars or arrays)."""
    return proportion_confint(k, n, alpha=0.05, method="wilson")
