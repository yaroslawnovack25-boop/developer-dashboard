"""
Переиспользуемые компоненты Streamlit-дашборда.
"""

import plotly.graph_objects as go
import plotly.express as px
import pandas as pd
import streamlit as st

PRIMARY = "#1F4E79"
SECONDARY = "#2E75B6"

STATUS_PLOTLY = {
    "GREEN": "#70AD47",
    "YELLOW": "#FFC000",
    "RED": "#FF0000",
    "NO_DATA": "#BFBFBF",
}

STATUS_LABELS = {
    "GREEN": "🟢 НОРМА",
    "YELLOW": "🟡 ВНИМАНИЕ",
    "RED": "🔴 КРИТИЧНО",
    "NO_DATA": "⚪ НЕТ ДАННЫХ",
}


def rag_badge(status: str) -> str:
    """Возвращает HTML-бейдж RAG-статуса."""
    colors = {
        "GREEN":   ("C6EFCE", "375623"),
        "YELLOW":  ("FFEB9C", "7D6608"),
        "RED":     ("FFC7CE", "9C0006"),
        "NO_DATA": ("F2F2F2", "666666"),
    }
    bg, fg = colors.get(status, ("F2F2F2", "333333"))
    label = STATUS_LABELS.get(status, status)
    return f'<span style="background:#{bg};color:#{fg};padding:2px 8px;border-radius:4px;font-weight:bold">{label}</span>'


def s_curve_chart(
    history: list,
    object_name: str = "",
    height: int = 350
) -> go.Figure:
    """Строит S-кривую выполнения (план vs факт)."""
    if not history:
        return go.Figure()

    df = pd.DataFrame(history)
    df["date"] = pd.to_datetime(df["date"])

    fig = go.Figure()
    if "plan_pct" in df.columns:
        fig.add_trace(go.Scatter(
            x=df["date"], y=df["plan_pct"],
            name="План", line=dict(color=SECONDARY, dash="dash", width=2),
        ))
    fig.add_trace(go.Scatter(
        x=df["date"], y=df["completion_pct"],
        name="Факт", line=dict(color="#70AD47", width=2),
        fill="tonexty" if "plan_pct" in df.columns else None,
        fillcolor="rgba(112,173,71,0.15)",
    ))
    fig.update_layout(
        title=f"S-кривая: {object_name}" if object_name else "S-кривая выполнения",
        xaxis_title="Дата",
        yaxis_title="% выполнения",
        height=height,
        plot_bgcolor="white",
        paper_bgcolor="white",
        legend=dict(orientation="h", y=-0.2),
        hovermode="x unified",
    )
    return fig


def plan_fact_bar_chart(
    rows: list,
    name_col: str = "row_name",
    plan_col: str = "plan",
    fact_col: str = "fact",
    title: str = "План vs Факт",
    height: int = 400
) -> go.Figure:
    """Строит сгруппированный бар-чарт план/факт."""
    if not rows:
        return go.Figure()

    df = pd.DataFrame(rows)
    df = df[df[name_col] != "ИТОГО"]

    fig = go.Figure(data=[
        go.Bar(name="План", x=df[name_col], y=df[plan_col], marker_color=SECONDARY, opacity=0.8),
        go.Bar(name="Факт", x=df[fact_col], y=df[fact_col], marker_color="#70AD47", opacity=0.9),
    ])
    fig.update_layout(
        barmode="group",
        title=title,
        height=height,
        plot_bgcolor="white",
        xaxis_tickangle=-45,
    )
    return fig


def risk_gauge(risk_index: float, object_name: str = "") -> go.Figure:
    """Строит спидометр индекса риска."""
    if risk_index < 40:
        color = "#70AD47"
        label = "НОРМА"
    elif risk_index < 70:
        color = "#FFC000"
        label = "ВНИМАНИЕ"
    else:
        color = "#FF0000"
        label = "КРИТИЧНО"

    fig = go.Figure(go.Indicator(
        mode="gauge+number+delta",
        value=risk_index,
        title={"text": f"Индекс риска<br>{object_name}"},
        gauge={
            "axis": {"range": [0, 100]},
            "bar": {"color": color},
            "steps": [
                {"range": [0, 40], "color": "#E2EFDA"},
                {"range": [40, 70], "color": "#FFEB9C"},
                {"range": [70, 100], "color": "#FFC7CE"},
            ],
            "threshold": {
                "line": {"color": "red", "width": 3},
                "thickness": 0.75,
                "value": 70
            },
        },
        number={"suffix": f" ({label})"},
    ))
    fig.update_layout(height=250)
    return fig


def completion_progress_bars(objects_df: pd.DataFrame):
    """Отображает прогресс-бары % выполнения для каждого объекта."""
    if objects_df.empty:
        return
    for _, row in objects_df.iterrows():
        name = row.get("object_name", "")
        pct = row.get("completion_pct", 0) or 0
        status = row.get("overall_status", "GREEN")
        color = {"GREEN": "#70AD47", "YELLOW": "#FFC000", "RED": "#FF0000"}.get(status, "#BFBFBF")

        col1, col2 = st.columns([3, 1])
        with col1:
            st.markdown(f"**{name}**")
            st.progress(min(int(pct), 100))
        with col2:
            st.markdown(f"**{pct:.1f}%**")
            st.markdown(rag_badge(status), unsafe_allow_html=True)


def issues_summary_table(issues: list) -> pd.DataFrame:
    """Формирует сводную таблицу проблем."""
    if not issues:
        return pd.DataFrame()
    df = pd.DataFrame(issues)
    display_cols = {
        "object_name": "Объект",
        "title": "Проблема",
        "severity": "Критичность",
        "block_type": "Блок",
        "responsible_name": "Ответственный",
        "due_date": "Срок",
        "status": "Статус",
    }
    available = [c for c in display_cols if c in df.columns]
    result = df[available].copy()
    result.columns = [display_cols[c] for c in available]
    return result


def kpi_card(title: str, value: str, delta: str = "", status: str = "GREEN"):
    """Отображает карточку KPI."""
    bg = {"GREEN": "#E2EFDA", "YELLOW": "#FFF2CC", "RED": "#FCE4EC"}.get(status, "#F5F5F5")
    border = {"GREEN": "#70AD47", "YELLOW": "#FFC000", "RED": "#FF0000"}.get(status, "#BFBFBF")
    delta_html = f'<p style="color:{"green" if not delta.startswith("-") else "red"};margin:0;font-size:0.85rem">{delta}</p>' if delta else ""
    st.markdown(
        f"""
        <div style="background:{bg};border-left:4px solid {border};
                    border-radius:6px;padding:12px 16px;margin-bottom:8px">
            <p style="color:#555;margin:0;font-size:0.8rem">{title}</p>
            <p style="font-size:1.4rem;font-weight:bold;margin:4px 0">{value}</p>
            {delta_html}
        </div>
        """,
        unsafe_allow_html=True
    )
