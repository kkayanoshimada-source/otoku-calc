from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

# 単位の基準換算レート（g, ml, 個 を基準=1とする）
UNIT_RATES = {
    "g": {"base": "g", "rate": 1},
    "kg": {"base": "g", "rate": 1000},
    "ml": {"base": "ml", "rate": 1},
    "L": {"base": "ml", "rate": 1000},
    "個": {"base": "個", "rate": 1},
}

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/compare", methods=["POST"])
def compare_items():
    """2つの商品の詳細比較をPython側で精密計算するAPI"""
    data = request.get_json()
    main_item = data.get("main")
    target_item = data.get("target")

    if not main_item or not target_item:
        return jsonify({"error": "比較対象が不足しています"}), 400

    main_unit_info = UNIT_RATES.get(main_item["unit"])
    target_unit_info = UNIT_RATES.get(target_item["unit"])

    if main_unit_info["base"] != target_unit_info["base"]:
        return jsonify({"error": "異なる種類の単位（例：gとml）は比較できません"}), 400

    base_unit = main_unit_info["base"]
    main_base_qty = float(main_item["quantity"]) * main_unit_info["rate"]
    target_base_qty = float(target_item["quantity"]) * target_unit_info["rate"]

    main_unit_price = float(main_item["price"]) / main_base_qty
    target_unit_price = float(target_item["price"]) / target_base_qty

    diff_per_unit = target_unit_price - main_unit_price
    total_saving = diff_per_unit * target_base_qty

    return jsonify({
        "base_unit": base_unit,
        "main_unit_price": round(main_unit_price, 4),
        "target_unit_price": round(target_unit_price, 4),
        "diff_per_unit": round(abs(diff_per_unit), 2),
        "total_saving": round(abs(total_saving)),
        "is_cheaper": diff_per_unit > 0,
        "is_same": abs(diff_per_unit) < 1e-9
    })

if __name__ == "__main__":
    app.run(debug=True)