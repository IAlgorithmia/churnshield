# ChurnShield - Converting Churn Risk to Revenue
### Apache, AWS, Django, Keras, Deep Learning

• Predicted top 5% churn risk on 100K KKBox users using temporal features and custom focal-loss LightGBM (7.4×
lift@5% vs. 2.6× heuristic baseline). Ablated SMOTE-ENN and class weighting under sliding-window CV.
• Built a PostgreSQL-queued MLOps retraining loop with champion–challenger gates, paired-bootstrap significance tests,
and atomic promote/rollback. Dockerized GitHub Actions builds, scans, and smoke-tests the stack in 6 min at $0 infra
cost.
• Shipped a rules-based cross-sell API with SHAP and rule traces (3.2× backtest upgrade lift), enforcing tenant isolation
via PostgreSQL row-level security
