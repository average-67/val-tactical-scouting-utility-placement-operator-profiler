def shrink_mean(mean: float, n: int, prior: float, k: float) -> float:
    return (mean * n + prior * k) / (n + k)
