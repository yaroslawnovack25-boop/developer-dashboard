"""
Генератор тестовых данных для дашборда.
Запуск: python sample_data_generator.py
Создаёт output/04_dashboard/sample_data.json с реалистичными данными
за последние 6 месяцев по 5 объектам.
"""

import json
import random
import os
from datetime import date, datetime, timedelta

random.seed(42)

OBJECTS = [
    {
        "object_id": "OBJ001",
        "object_name": 'ЖК "Северный квартал"',
        "object_type": "ЖК",
        "region": "Москва",
        "project_manager": "Иванов И.И.",
        "total_budget": 2_500_000_000,
        "overall_status": "GREEN",
        "completion_pct": 87.0,
        "risk_index": 15.0,
        "scenario": "good",
    },
    {
        "object_id": "OBJ002",
        "object_name": 'ЖК "Солнечный"',
        "object_type": "ЖК",
        "region": "Краснодар",
        "project_manager": "Петров П.П.",
        "total_budget": 1_800_000_000,
        "overall_status": "YELLOW",
        "completion_pct": 71.0,
        "risk_index": 48.0,
        "scenario": "mto_problem",
    },
    {
        "object_id": "OBJ003",
        "object_name": 'Бизнес-центр "Горизонт"',
        "object_type": "БЦ",
        "region": "Москва",
        "project_manager": "Сидоров С.С.",
        "total_budget": 3_200_000_000,
        "overall_status": "RED",
        "completion_pct": 61.0,
        "risk_index": 78.5,
        "scenario": "financial_crisis",
    },
    {
        "object_id": "OBJ004",
        "object_name": 'ЖК "Парковый"',
        "object_type": "ЖК",
        "region": "Сочи",
        "project_manager": "Козлов К.К.",
        "total_budget": 1_200_000_000,
        "overall_status": "GREEN",
        "completion_pct": 94.0,
        "risk_index": 8.0,
        "scenario": "excellent",
    },
    {
        "object_id": "OBJ005",
        "object_name": 'ТЦ "Меридиан"',
        "object_type": "ТЦ",
        "region": "Екатеринбург",
        "project_manager": "Новиков Н.Н.",
        "total_budget": 2_100_000_000,
        "overall_status": "YELLOW",
        "completion_pct": 78.0,
        "risk_index": 42.0,
        "scenario": "quality_issues",
    },
]


def status_from_pct(pct, noise=0.0):
    val = pct + random.uniform(-noise, noise)
    if val >= 95:
        return "GREEN"
    elif val >= 80:
        return "YELLOW"
    return "RED"


def generate_financial_rows(budget, scenario, completion):
    categories = [
        "СМР — нулевой цикл", "СМР — коробка", "СМР — отделка",
        "СМР — инженерные системы", "СМР — благоустройство",
        "Проектирование", "Технадзор", "Прочие затраты",
    ]
    rows = []
    total_plan = 0
    total_fact = 0
    for cat in categories:
        share = random.uniform(0.04, 0.25)
        cat_budget = budget * share
        plan = cat_budget * completion / 100 * random.uniform(0.95, 1.05)
        if scenario == "financial_crisis":
            fact = plan * random.uniform(0.65, 0.80)
        elif scenario == "excellent":
            fact = plan * random.uniform(0.97, 1.02)
        else:
            fact = plan * random.uniform(0.88, 1.05)
        delta = fact - plan
        delta_pct = (delta / plan * 100) if plan else 0
        total_plan += plan
        total_fact += fact
        rows.append({
            "row_name": cat,
            "plan": round(plan),
            "fact": round(fact),
            "delta": round(delta),
            "delta_pct": round(delta_pct, 1),
            "status": status_from_pct(100 + delta_pct, 5),
        })
    rows.append({
        "row_name": "ИТОГО",
        "plan": round(total_plan),
        "fact": round(total_fact),
        "delta": round(total_fact - total_plan),
        "delta_pct": round((total_fact - total_plan) / total_plan * 100, 1) if total_plan else 0,
        "status": status_from_pct(total_fact / total_plan * 100 if total_plan else 0),
    })
    return rows


def generate_production_rows(scenario, completion):
    work_types = [
        "Земляные работы", "Фундаменты", "Стены подвала",
        "Перекрытия", "Стены надземной части", "Кровля",
        "Фасад", "Внутренняя отделка", "Инженерные системы",
        "Благоустройство",
    ]
    rows = []
    for wt in work_types:
        vol = random.uniform(500, 5000)
        done_before = vol * random.uniform(0.3, 0.6)
        plan_period = vol * completion / 100 * random.uniform(0.08, 0.15)
        if scenario == "financial_crisis":
            fact_period = plan_period * random.uniform(0.60, 0.75)
        elif scenario == "excellent":
            fact_period = plan_period * random.uniform(0.97, 1.05)
        else:
            fact_period = plan_period * random.uniform(0.80, 1.02)
        delta = fact_period - plan_period
        pct = (fact_period / plan_period * 100) if plan_period else 0
        rows.append({
            "row_name": wt,
            "plan": round(plan_period, 1),
            "fact": round(fact_period, 1),
            "delta": round(delta, 1),
            "completion_pct": round(pct, 1),
            "status": status_from_pct(pct, 5),
        })
    return rows


def generate_history(obj, n_weeks=24):
    """Генерирует историю выполнения за n_weeks недель."""
    today = date.today()
    history = []
    base_pct = obj["completion_pct"] - n_weeks * 0.8

    for i in range(n_weeks):
        week_date = today - timedelta(weeks=(n_weeks - i))
        pct = max(0, min(100, base_pct + i * 0.8 + random.uniform(-3, 3)))
        history.append({
            "date": str(week_date),
            "completion_pct": round(pct, 1),
            "plan_pct": round(base_pct + i * 0.9, 1),
        })
    return history


def generate_open_issues(scenario, object_id):
    issues = []
    templates = {
        "financial_crisis": [
            {"title": "Финансовое отклонение -23%", "severity": "CRITICAL", "block": "FINANCIAL"},
            {"title": "Задержка оплаты подрядчику ООО 'СтройМонтаж'", "severity": "CRITICAL", "block": "FINANCIAL"},
            {"title": "Кассовый разрыв в марте 15 млн руб.", "severity": "WARNING", "block": "FINANCIAL"},
            {"title": "Отставание по СМР 18 дней", "severity": "CRITICAL", "block": "PRODUCTION"},
        ],
        "mto_problem": [
            {"title": "Дефицит арматуры: остаток 12 т при норме 45 т", "severity": "CRITICAL", "block": "MTO"},
            {"title": "Задержка поставки бетона на 5 дней", "severity": "WARNING", "block": "MTO"},
            {"title": "Нехватка монтажников 8 чел.", "severity": "WARNING", "block": "HR"},
        ],
        "quality_issues": [
            {"title": "12 открытых замечаний технадзора", "severity": "WARNING", "block": "QUALITY"},
            {"title": "Предписание Ростехнадзора №123 — срок истёк", "severity": "CRITICAL", "block": "ADMIN"},
            {"title": "Не закрыто 3 акта скрытых работ", "severity": "WARNING", "block": "QUALITY"},
            {"title": "Несоответствие бетона по прочности (партия 05.03)", "severity": "CRITICAL", "block": "QUALITY"},
        ],
        "good": [
            {"title": "Требуется продление разрешения на строительство (осталось 45 дней)", "severity": "WARNING", "block": "ADMIN"},
        ],
        "excellent": [],
    }
    for i, tmpl in enumerate(templates.get(scenario, []), start=1):
        issues.append({
            "id": i,
            "object_id": object_id,
            "title": tmpl["title"],
            "severity": tmpl["severity"],
            "block_type": tmpl["block"],
            "status": "OPEN",
            "created_at": str(date.today() - timedelta(days=random.randint(1, 20))),
            "due_date": str(date.today() + timedelta(days=random.randint(1, 10))),
            "responsible_name": random.choice(["Иванов А.С.", "Петрова М.В.", "Сидоров Д.К."]),
        })
    return issues


def generate_block_statuses(scenario):
    """Генерирует RAG-статусы по всем 6 блокам."""
    mapping = {
        "good": {
            "financial_status": "GREEN",
            "production_status": "GREEN",
            "mto_status": "GREEN",
            "hr_status": "GREEN",
            "quality_status": "YELLOW",
            "admin_status": "GREEN",
        },
        "mto_problem": {
            "financial_status": "YELLOW",
            "production_status": "YELLOW",
            "mto_status": "RED",
            "hr_status": "YELLOW",
            "quality_status": "GREEN",
            "admin_status": "GREEN",
        },
        "financial_crisis": {
            "financial_status": "RED",
            "production_status": "RED",
            "mto_status": "YELLOW",
            "hr_status": "GREEN",
            "quality_status": "YELLOW",
            "admin_status": "GREEN",
        },
        "excellent": {
            "financial_status": "GREEN",
            "production_status": "GREEN",
            "mto_status": "GREEN",
            "hr_status": "GREEN",
            "quality_status": "GREEN",
            "admin_status": "GREEN",
        },
        "quality_issues": {
            "financial_status": "YELLOW",
            "production_status": "YELLOW",
            "mto_status": "GREEN",
            "hr_status": "GREEN",
            "quality_status": "RED",
            "admin_status": "RED",
        },
    }
    return mapping.get(scenario, {})


def generate_sample_data():
    today = date.today()
    objects_data = []

    for obj in OBJECTS:
        scenario = obj["scenario"]
        block_statuses = generate_block_statuses(scenario)
        issues = generate_open_issues(scenario, obj["object_id"])
        history = generate_history(obj)
        fin_rows = generate_financial_rows(obj["total_budget"], scenario, obj["completion_pct"])
        prod_rows = generate_production_rows(scenario, obj["completion_pct"])

        objects_data.append({
            **obj,
            **block_statuses,
            "open_issues_count": len(issues),
            "critical_issues": [
                i["title"] for i in issues if i["severity"] == "CRITICAL"
            ],
            "last_report_date": str(today - timedelta(days=random.randint(0, 1))),
            "days_since_last_report": random.randint(0, 1),
            "history": history,
            "financial_rows": fin_rows,
            "production_rows": prod_rows,
            "issues": issues,
        })

    # Сводные KPI портфеля
    total_plan = sum(
        r["plan"] for o in objects_data
        for r in o["financial_rows"] if r["row_name"] == "ИТОГО"
    )
    total_fact = sum(
        r["fact"] for o in objects_data
        for r in o["financial_rows"] if r["row_name"] == "ИТОГО"
    )

    portfolio_kpi = {
        "total_budget": sum(o["total_budget"] for o in OBJECTS),
        "total_plan": round(total_plan),
        "total_spent": round(total_fact),
        "avg_completion_pct": round(
            sum(o["completion_pct"] for o in OBJECTS) / len(OBJECTS), 1
        ),
        "objects_red": sum(1 for o in objects_data if o["overall_status"] == "RED"),
        "objects_yellow": sum(1 for o in objects_data if o["overall_status"] == "YELLOW"),
        "objects_green": sum(1 for o in objects_data if o["overall_status"] == "GREEN"),
        "total_open_issues": sum(o["open_issues_count"] for o in objects_data),
        "total_objects": len(objects_data),
    }

    # Еженедельный план/факт по периодам (для финансового графика)
    weekly_series = []
    for week_offset in range(24, 0, -1):
        week_date = today - timedelta(weeks=week_offset)
        plan_w = total_plan / 24 * random.uniform(0.9, 1.1)
        fact_w = plan_w * random.uniform(0.82, 1.05)
        weekly_series.append({
            "date": str(week_date),
            "plan": round(plan_w),
            "fact": round(fact_w),
        })

    snapshot = {
        "snapshot_date": str(today),
        "generated_at": datetime.now().isoformat(),
        "objects": objects_data,
        "portfolio_kpi": portfolio_kpi,
        "weekly_financial_series": weekly_series,
        "missing_reports": [],
    }

    return snapshot


def main():
    data = generate_sample_data()

    output_dir = os.path.dirname(os.path.abspath(__file__))
    output_path = os.path.join(output_dir, "sample_data.json")

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2, default=str)

    print(f"Тестовые данные сгенерированы: {output_path}")
    print(f"  Объектов: {len(data['objects'])}")
    print(f"  Портфель: бюджет {data['portfolio_kpi']['total_budget']:,.0f} руб.")
    print(f"  Статусы: RED={data['portfolio_kpi']['objects_red']} "
          f"YELLOW={data['portfolio_kpi']['objects_yellow']} "
          f"GREEN={data['portfolio_kpi']['objects_green']}")
    return output_path


if __name__ == "__main__":
    main()
