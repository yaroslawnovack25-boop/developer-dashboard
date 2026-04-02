"""
Streamlit дашборд системы первичной отчётности девелопера.
Запуск: streamlit run dashboard_app.py
"""

import json
import os
from datetime import datetime, date

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

# ─── Конфигурация страницы ───────────────────────────────────────────────────
st.set_page_config(
    page_title="Система отчётности | Девелопер",
    page_icon="🏗️",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ─── Корпоративные цвета ────────────────────────────────────────────────────
PRIMARY = "#1F4E79"
SECONDARY = "#2E75B6"
GREEN = "#C6EFCE"
YELLOW = "#FFEB9C"
RED = "#FFC7CE"
GREEN_TEXT = "#375623"
YELLOW_TEXT = "#7D6608"
RED_TEXT = "#9C0006"

STATUS_COLORS = {
    "GREEN": GREEN,
    "YELLOW": YELLOW,
    "RED": RED,
    "NO_DATA": "#F2F2F2",
}
STATUS_LABELS = {
    "GREEN": "🟢 НОРМА",
    "YELLOW": "🟡 ВНИМАНИЕ",
    "RED": "🔴 КРИТИЧНО",
    "NO_DATA": "⚪ НЕТ ДАННЫХ",
}
STATUS_PLOTLY = {
    "GREEN": "#70AD47",
    "YELLOW": "#FFC000",
    "RED": "#FF0000",
    "NO_DATA": "#BFBFBF",
}

BLOCK_LABELS = {
    "financial_status": "Финансы",
    "production_status": "Производство",
    "mto_status": "МТО",
    "hr_status": "Кадры",
    "quality_status": "Качество",
    "admin_status": "Разрешения",
}

# ─── CSS ─────────────────────────────────────────────────────────────────────
st.markdown(f"""
<style>
    .main-header {{
        background: linear-gradient(135deg, {PRIMARY}, {SECONDARY});
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        margin-bottom: 1.2rem;
    }}
    .metric-card {{
        background: white;
        border-radius: 8px;
        padding: 1rem;
        border-left: 4px solid {SECONDARY};
        box-shadow: 0 2px 4px rgba(0,0,0,0.08);
    }}
    .status-badge-red    {{ background:{RED};    color:{RED_TEXT};    padding:2px 8px; border-radius:4px; font-weight:bold; }}
    .status-badge-yellow {{ background:{YELLOW}; color:{YELLOW_TEXT}; padding:2px 8px; border-radius:4px; font-weight:bold; }}
    .status-badge-green  {{ background:{GREEN};  color:{GREEN_TEXT};  padding:2px 8px; border-radius:4px; font-weight:bold; }}
    .footer {{ color: #888; font-size: 0.8rem; text-align: center; padding: 1rem 0; }}
</style>
""", unsafe_allow_html=True)


# ─── Загрузка данных ─────────────────────────────────────────────────────────

@st.cache_data(ttl=300)
def load_data() -> dict:
    """Загружает данные из БД или fallback на sample_data.json."""
    database_url = os.environ.get("DATABASE_URL", "")

    if database_url:
        try:
            from sqlalchemy import create_engine, text
            engine = create_engine(database_url, pool_pre_ping=True)
            with engine.connect() as conn:
                result = conn.execute(
                    text("SELECT objects_json, portfolio_kpi_json, generated_at FROM portfolio_snapshots ORDER BY snapshot_date DESC LIMIT 1")
                ).fetchone()
            if result:
                return {
                    "objects": json.loads(result[0]),
                    "portfolio_kpi": json.loads(result[1]),
                    "snapshot_date": str(date.today()),
                    "generated_at": str(result[2]),
                }
        except Exception as e:
            st.sidebar.warning(f"БД недоступна: {e}. Загружаю тестовые данные.")

    # Fallback: sample_data.json
    data_path = os.path.join(os.path.dirname(__file__), "sample_data.json")
    if not os.path.exists(data_path):
        # Генерируем данные на лету
        from sample_data_generator import generate_sample_data
        return generate_sample_data()

    with open(data_path, "r", encoding="utf-8") as f:
        return json.load(f)


def get_objects_df(data: dict) -> pd.DataFrame:
    objects = data.get("objects", [])
    if not objects:
        return pd.DataFrame()
    df = pd.DataFrame(objects)
    return df


# ─── Sidebar ─────────────────────────────────────────────────────────────────

def render_sidebar(data: dict):
    with st.sidebar:
        st.markdown(
            f'<div style="background:{PRIMARY};color:white;padding:12px;border-radius:8px;'
            f'text-align:center;font-weight:bold;font-size:1.1rem;">🏗️ ДЕВЕЛОПЕР</div>',
            unsafe_allow_html=True
        )
        st.markdown("---")
        page = st.radio(
            "Навигация",
            ["📊 Портфель объектов", "🏢 Объект: детали",
             "💰 Финансы", "🔨 Производство", "🚨 Алерты"],
            label_visibility="collapsed"
        )
        st.markdown("---")
        kpi = data.get("portfolio_kpi", {})
        st.markdown("**Сводка портфеля**")
        st.markdown(f"🔴 Критических: **{kpi.get('objects_red', 0)}**")
        st.markdown(f"🟡 С замечаниями: **{kpi.get('objects_yellow', 0)}**")
        st.markdown(f"🟢 В норме: **{kpi.get('objects_green', 0)}**")
        st.markdown("---")
        updated = data.get("generated_at", datetime.now().isoformat())
        st.markdown(
            f'<p class="footer">Обновлено:<br>{updated[:16].replace("T", " ")}</p>',
            unsafe_allow_html=True
        )
    return page


# ─── Страница 1: Портфель объектов ──────────────────────────────────────────

def page_portfolio(data: dict):
    st.markdown(
        '<div class="main-header"><h2 style="margin:0">📊 Портфель объектов</h2></div>',
        unsafe_allow_html=True
    )

    kpi = data.get("portfolio_kpi", {})
    df = get_objects_df(data)

    # Метрики
    col1, col2, col3, col4, col5 = st.columns(5)
    with col1:
        st.metric("Всего объектов", kpi.get("total_objects", len(df)))
    with col2:
        st.metric("🔴 Критических", kpi.get("objects_red", 0))
    with col3:
        st.metric("🟡 С замечаниями", kpi.get("objects_yellow", 0))
    with col4:
        st.metric("🟢 В норме", kpi.get("objects_green", 0))
    with col5:
        avg = kpi.get("avg_completion_pct", 0)
        st.metric("Ср. выполнение", f"{avg:.1f}%")

    st.markdown("---")

    if df.empty:
        st.warning("Данные по объектам не загружены.")
        return

    # Фильтры
    col_f1, col_f2, col_f3 = st.columns(3)
    with col_f1:
        statuses = ["Все"] + df["overall_status"].unique().tolist()
        sel_status = st.selectbox("Фильтр по статусу", statuses)
    with col_f2:
        regions = ["Все"] + sorted(df["region"].dropna().unique().tolist())
        sel_region = st.selectbox("Фильтр по региону", regions)
    with col_f3:
        types = ["Все"] + sorted(df["object_type"].dropna().unique().tolist())
        sel_type = st.selectbox("Фильтр по типу", types)

    filtered = df.copy()
    if sel_status != "Все":
        filtered = filtered[filtered["overall_status"] == sel_status]
    if sel_region != "Все":
        filtered = filtered[filtered["region"] == sel_region]
    if sel_type != "Все":
        filtered = filtered[filtered["object_type"] == sel_type]

    # Таблица объектов
    st.subheader(f"Объекты ({len(filtered)})")

    display_cols = {
        "object_name": "Объект",
        "overall_status": "Статус",
        "completion_pct": "Вып.%",
        "risk_index": "Риск",
        "financial_status": "Финансы",
        "production_status": "Произв.",
        "mto_status": "МТО",
        "hr_status": "Кадры",
        "quality_status": "Качество",
        "admin_status": "Разреш.",
        "open_issues_count": "Проблем",
        "days_since_last_report": "Дней без отч.",
    }

    available = [c for c in display_cols.keys() if c in filtered.columns]
    show_df = filtered[available].copy()
    show_df.columns = [display_cols[c] for c in available]

    def style_row(row):
        status_col = "Статус"
        styles = [""] * len(row)
        if status_col in row.index:
            s = row[status_col]
            bg = STATUS_COLORS.get(s, "#FFFFFF")
            styles = [f"background-color: {bg}20"] * len(row)
        return styles

    # Замена кодов на читаемые метки
    for col in ["Статус", "Финансы", "Произв.", "МТО", "Кадры", "Качество", "Разреш."]:
        if col in show_df.columns:
            show_df[col] = show_df[col].map(lambda x: STATUS_LABELS.get(x, x))

    st.dataframe(show_df.style.apply(style_row, axis=1), use_container_width=True, height=350)

    # Bubble chart: риск vs выполнение
    if "completion_pct" in filtered.columns and "risk_index" in filtered.columns:
        st.subheader("Карта рисков: выполнение vs индекс риска")
        fig = px.scatter(
            filtered,
            x="completion_pct", y="risk_index",
            size="open_issues_count",
            color="overall_status",
            color_discrete_map=STATUS_PLOTLY,
            hover_name="object_name",
            text="object_name",
            labels={"completion_pct": "% выполнения", "risk_index": "Индекс риска"},
            title="",
        )
        fig.update_traces(textposition="top center", marker=dict(sizemin=10))
        fig.add_hline(y=70, line_dash="dash", line_color="red", annotation_text="Критичный риск")
        fig.add_vline(x=80, line_dash="dash", line_color="orange", annotation_text="80%")
        fig.update_layout(height=400, plot_bgcolor="white", paper_bgcolor="white")
        st.plotly_chart(fig, use_container_width=True)


# ─── Страница 2: Объект: детали ──────────────────────────────────────────────

def page_object_detail(data: dict):
    st.markdown(
        '<div class="main-header"><h2 style="margin:0">🏢 Объект: детали</h2></div>',
        unsafe_allow_html=True
    )
    df = get_objects_df(data)
    if df.empty:
        st.warning("Нет данных об объектах.")
        return

    obj_names = df["object_name"].tolist()
    sel_name = st.selectbox("Выберите объект", obj_names)

    obj = df[df["object_name"] == sel_name].iloc[0].to_dict()

    # Метрики объекта
    col1, col2, col3, col4 = st.columns(4)
    with col1:
        st.metric("Статус", STATUS_LABELS.get(obj.get("overall_status"), obj.get("overall_status")))
    with col2:
        st.metric("Выполнение", f"{obj.get('completion_pct', 0):.1f}%")
    with col3:
        st.metric("Индекс риска", f"{obj.get('risk_index', 0):.1f}")
    with col4:
        st.metric("Открытых проблем", obj.get("open_issues_count", 0))

    st.markdown("---")

    # Вкладки по блокам
    tab_names = ["📋 Сводка", "💰 Финансы", "🔨 Производство", "📦 МТО", "👷 Кадры", "✅ Качество", "📄 Разрешения"]
    tabs = st.tabs(tab_names)

    with tabs[0]:
        col_a, col_b = st.columns(2)
        with col_a:
            st.subheader("Статусы по блокам")
            for key, label in BLOCK_LABELS.items():
                s = obj.get(key, "NO_DATA")
                badge = STATUS_LABELS.get(s, s)
                st.markdown(f"**{label}:** {badge}")

        with col_b:
            # S-кривая
            history = obj.get("history", [])
            if history:
                hist_df = pd.DataFrame(history)
                hist_df["date"] = pd.to_datetime(hist_df["date"])
                fig = go.Figure()
                fig.add_trace(go.Scatter(
                    x=hist_df["date"], y=hist_df["plan_pct"],
                    name="План", line=dict(color=SECONDARY, dash="dash"),
                ))
                fig.add_trace(go.Scatter(
                    x=hist_df["date"], y=hist_df["completion_pct"],
                    name="Факт", line=dict(color=STATUS_PLOTLY.get(obj.get("overall_status", "GREEN"))),
                    fill="tonexty", fillcolor="rgba(46,117,182,0.1)",
                ))
                fig.update_layout(
                    title="S-кривая выполнения",
                    xaxis_title="Дата", yaxis_title="% выполнения",
                    height=300, plot_bgcolor="white",
                    legend=dict(orientation="h"),
                )
                st.plotly_chart(fig, use_container_width=True)

    with tabs[1]:
        rows = obj.get("financial_rows", [])
        if rows:
            fin_df = pd.DataFrame(rows)
            st.dataframe(fin_df, use_container_width=True)
        else:
            st.info("Данные финансового блока отсутствуют.")

    with tabs[2]:
        rows = obj.get("production_rows", [])
        if rows:
            prod_df = pd.DataFrame(rows)
            st.dataframe(prod_df, use_container_width=True)
        else:
            st.info("Данные производственного блока отсутствуют.")

    with tabs[3]:
        st.info("Данные МТО: загружаются из БД при подключении.")
    with tabs[4]:
        st.info("Данные кадрового блока: загружаются из БД при подключении.")
    with tabs[5]:
        st.info("Данные технадзора: загружаются из БД при подключении.")
    with tabs[6]:
        st.info("Данные разрешительного блока: загружаются из БД при подключении.")

    # Открытые проблемы
    issues = obj.get("issues", [])
    if issues:
        st.subheader("🚨 Открытые проблемы объекта")
        issues_df = pd.DataFrame(issues)[["title", "severity", "block_type", "responsible_name", "due_date"]]
        issues_df.columns = ["Проблема", "Критичность", "Блок", "Ответственный", "Срок"]
        st.dataframe(issues_df, use_container_width=True, height=250)


# ─── Страница 3: Финансы ─────────────────────────────────────────────────────

def page_finance(data: dict):
    st.markdown(
        '<div class="main-header"><h2 style="margin:0">💰 Финансы</h2></div>',
        unsafe_allow_html=True
    )
    kpi = data.get("portfolio_kpi", {})
    df = get_objects_df(data)

    # Метрики
    col1, col2, col3 = st.columns(3)
    with col1:
        budget = kpi.get("total_budget", 0)
        st.metric("Общий бюджет портфеля", f"{budget/1e9:.2f} млрд руб.")
    with col2:
        spent = kpi.get("total_spent", 0)
        st.metric("Фактическое освоение", f"{spent/1e9:.2f} млрд руб.")
    with col3:
        if budget:
            pct = spent / budget * 100
            st.metric("% освоения от бюджета", f"{pct:.1f}%")

    st.markdown("---")

    # Waterfall chart
    if not df.empty and "financial_rows" in df.columns:
        st.subheader("Waterfall: бюджет → освоение → прогноз")
        budget_total = kpi.get("total_budget", 0)
        plan_total = kpi.get("total_plan", 0)
        fact_total = kpi.get("total_spent", 0)

        fig = go.Figure(go.Waterfall(
            name="Финансовая воронка",
            orientation="v",
            measure=["absolute", "relative", "relative", "total"],
            x=["Бюджет", "Плановое освоение", "Отклонение", "Итого факт"],
            y=[budget_total, plan_total - budget_total, fact_total - plan_total, 0],
            text=[f"{budget_total/1e9:.2f} млрд", f"{plan_total/1e9:.2f} млрд",
                  f"{(fact_total - plan_total)/1e6:.0f} млн", f"{fact_total/1e9:.2f} млрд"],
            textposition="outside",
            connector={"line": {"color": "rgb(63, 63, 63)"}},
        ))
        fig.update_layout(height=400, plot_bgcolor="white")
        st.plotly_chart(fig, use_container_width=True)

    # Недельный план/факт
    weekly = data.get("weekly_financial_series", [])
    if weekly:
        st.subheader("Еженедельное освоение: план vs факт")
        w_df = pd.DataFrame(weekly)
        w_df["date"] = pd.to_datetime(w_df["date"])
        fig = go.Figure()
        fig.add_trace(go.Bar(
            x=w_df["date"], y=w_df["plan"] / 1e6,
            name="План", marker_color=SECONDARY, opacity=0.7,
        ))
        fig.add_trace(go.Bar(
            x=w_df["date"], y=w_df["fact"] / 1e6,
            name="Факт", marker_color="#70AD47", opacity=0.9,
        ))
        fig.update_layout(
            barmode="group", height=350,
            xaxis_title="Неделя", yaxis_title="млн руб.",
            plot_bgcolor="white",
        )
        st.plotly_chart(fig, use_container_width=True)

    # Статус по объектам
    if not df.empty:
        st.subheader("Финансовый статус по объектам")
        fin_df = df[["object_name", "financial_status", "completion_pct", "total_budget"]].copy()
        fin_df["Статус"] = fin_df["financial_status"].map(STATUS_LABELS)
        fin_df["Бюджет (млрд)"] = (fin_df["total_budget"] / 1e9).round(2)
        fin_df = fin_df.rename(columns={"object_name": "Объект", "completion_pct": "Вып.%"})
        st.dataframe(fin_df[["Объект", "Статус", "Вып.%", "Бюджет (млрд)"]], use_container_width=True)


# ─── Страница 4: Производство ────────────────────────────────────────────────

def page_production(data: dict):
    st.markdown(
        '<div class="main-header"><h2 style="margin:0">🔨 Производство</h2></div>',
        unsafe_allow_html=True
    )
    df = get_objects_df(data)
    if df.empty:
        st.warning("Нет данных.")
        return

    # S-кривые всех объектов
    st.subheader("S-кривые выполнения по всем объектам")
    fig = go.Figure()

    for _, obj in df.iterrows():
        history = obj.get("history", [])
        if history:
            h_df = pd.DataFrame(history)
            h_df["date"] = pd.to_datetime(h_df["date"])
            fig.add_trace(go.Scatter(
                x=h_df["date"], y=h_df["completion_pct"],
                name=obj["object_name"],
                mode="lines+markers",
                marker=dict(size=4),
            ))

    fig.update_layout(
        height=400, plot_bgcolor="white",
        xaxis_title="Дата", yaxis_title="% выполнения",
        legend=dict(orientation="h", y=-0.2),
    )
    st.plotly_chart(fig, use_container_width=True)

    # Heatmap выполнения
    st.subheader("Тепловая карта: % выполнения по объектам")
    work_types = [
        "Земляные работы", "Фундаменты", "Перекрытия",
        "Стены надземной части", "Кровля", "Фасад",
        "Внутренняя отделка", "Инженерные системы",
    ]

    heat_data = []
    for _, obj in df.iterrows():
        rows = obj.get("production_rows", [])
        if rows:
            for row in rows:
                heat_data.append({
                    "Объект": obj["object_name"][:15],
                    "Вид работ": row.get("row_name", "")[:20],
                    "Выполнение": row.get("completion_pct", 0),
                })

    if heat_data:
        heat_df = pd.DataFrame(heat_data)
        pivot = heat_df.pivot_table(
            index="Объект", columns="Вид работ", values="Выполнение", aggfunc="mean"
        ).fillna(0)
        fig_heat = px.imshow(
            pivot,
            color_continuous_scale=["red", "yellow", "green"],
            zmin=0, zmax=120,
            aspect="auto",
        )
        fig_heat.update_layout(height=280)
        st.plotly_chart(fig_heat, use_container_width=True)

    # Объекты с отставанием
    st.subheader("Объекты с отставанием > 5%")
    lagging = df[df.get("production_status", "GREEN").notna()].copy() if "production_status" in df.columns else pd.DataFrame()
    if not lagging.empty:
        lagging_df = df[df["production_status"].isin(["RED", "YELLOW"])][
            ["object_name", "production_status", "completion_pct", "risk_index"]
        ].copy()
        lagging_df.columns = ["Объект", "Статус производства", "% выполнения", "Индекс риска"]
        lagging_df["Статус производства"] = lagging_df["Статус производства"].map(STATUS_LABELS)
        st.dataframe(lagging_df, use_container_width=True)


# ─── Страница 5: Алерты ─────────────────────────────────────────────────────

def page_alerts(data: dict):
    st.markdown(
        '<div class="main-header"><h2 style="margin:0">🚨 Алерты и проблемы</h2></div>',
        unsafe_allow_html=True
    )
    df = get_objects_df(data)

    # Собираем все проблемы
    all_issues = []
    for _, obj in df.iterrows():
        for issue in obj.get("issues", []):
            issue["object_name"] = obj.get("object_name", "")
            all_issues.append(issue)

    if not all_issues:
        st.success("Открытых проблем нет.")
        return

    issues_df = pd.DataFrame(all_issues)

    # Фильтры
    col1, col2 = st.columns(2)
    with col1:
        sel_sev = st.multiselect(
            "Критичность",
            ["CRITICAL", "WARNING", "INFO"],
            default=["CRITICAL", "WARNING"]
        )
    with col2:
        search = st.text_input("🔍 Поиск по тексту проблемы")

    filtered_issues = issues_df.copy()
    if sel_sev:
        filtered_issues = filtered_issues[filtered_issues["severity"].isin(sel_sev)]
    if search:
        filtered_issues = filtered_issues[
            filtered_issues["title"].str.contains(search, case=False, na=False)
        ]

    # Метрики
    critical_count = len(filtered_issues[filtered_issues["severity"] == "CRITICAL"])
    warning_count = len(filtered_issues[filtered_issues["severity"] == "WARNING"])
    col_m1, col_m2, col_m3 = st.columns(3)
    col_m1.metric("🔴 Критических", critical_count)
    col_m2.metric("🟡 Предупреждений", warning_count)
    col_m3.metric("Всего открытых", len(filtered_issues))

    st.markdown("---")

    # КРИТИЧНО
    crit = filtered_issues[filtered_issues["severity"] == "CRITICAL"]
    if not crit.empty:
        st.subheader("🔴 КРИТИЧНО")
        crit_display = crit[["object_name", "title", "block_type", "responsible_name", "due_date"]].copy()
        crit_display.columns = ["Объект", "Проблема", "Блок", "Ответственный", "Срок"]
        st.dataframe(
            crit_display.style.applymap(lambda v: f"background-color: {RED}", subset=["Проблема"]),
            use_container_width=True
        )

    # ВНИМАНИЕ
    warn = filtered_issues[filtered_issues["severity"] == "WARNING"]
    if not warn.empty:
        st.subheader("🟡 ВНИМАНИЕ")
        warn_display = warn[["object_name", "title", "block_type", "responsible_name", "due_date"]].copy()
        warn_display.columns = ["Объект", "Проблема", "Блок", "Ответственный", "Срок"]
        st.dataframe(
            warn_display.style.applymap(lambda v: f"background-color: {YELLOW}80", subset=["Проблема"]),
            use_container_width=True
        )

    st.markdown("---")
    if st.button("📋 Сформировать задачу по выбранной проблеме"):
        st.info("Интеграция с системой задач (Jira / Asana) — требует настройки.")


# ─── Главный роутер ─────────────────────────────────────────────────────────

def main():
    data = load_data()
    page = render_sidebar(data)

    if page == "📊 Портфель объектов":
        page_portfolio(data)
    elif page == "🏢 Объект: детали":
        page_object_detail(data)
    elif page == "💰 Финансы":
        page_finance(data)
    elif page == "🔨 Производство":
        page_production(data)
    elif page == "🚨 Алерты":
        page_alerts(data)

    # Footer
    st.markdown("---")
    st.markdown(
        f'<p class="footer">Система первичной отчётности | '
        f'Данные на: {data.get("snapshot_date", date.today())} | '
        f'Claude Code 2026</p>',
        unsafe_allow_html=True
    )


if __name__ == "__main__":
    main()
