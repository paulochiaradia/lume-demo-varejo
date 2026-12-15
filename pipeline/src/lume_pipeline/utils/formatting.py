from __future__ import annotations


def fmt_num(value: float, decimals: int = 1) -> str:
    formatted = f"{value:,.{decimals}f}"
    return formatted.replace(",", "X").replace(".", ",").replace("X", ".")


def fmt_int(value: int | float) -> str:
    return f"{int(round(value)):,}".replace(",", ".")


def fmt_brl(value: float, decimals: int = 2) -> str:
    sign = "-" if value < 0 else ""
    return f"{sign}R$ {fmt_num(abs(value), decimals)}"


def fmt_brl_compact(value: float) -> str:
    sign = "-" if value < 0 else ""
    abs_val = abs(value)
    if abs_val >= 1_000_000:
        return f"{sign}R$ {fmt_num(abs_val / 1_000_000, 1)} mi"
    if abs_val >= 1_000:
        return f"{sign}R$ {fmt_num(abs_val / 1_000, 1)} mil"
    return f"{sign}R$ {fmt_num(abs_val, 0)}"


def fmt_pct(value: float, decimals: int = 1) -> str:
    return f"{fmt_num(value, decimals)}%"


def fmt_min(value: float, decimals: int = 1) -> str:
    return f"{fmt_num(value, decimals)} min"


def fmt_lift(value: float) -> str:
    return f"{fmt_num(value, 2)}×"