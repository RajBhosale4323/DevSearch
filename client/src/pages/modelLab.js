const isLabel = task => task === 'classification' || task === 'text';
const quote = JSON.stringify;
export const install = 'python -m pip install "scikit-learn>=1.4" "pandas>=2" joblib numpy';

export function suggestInputs(headers, rows, target) {
    const features = headers.filter(h => h !== target);
    const length = h => rows.slice(0, 100).reduce((n, row) => n + (row[headers.indexOf(h)] || '').trim().length, 0);
    return {
        text: features.find(h => /^(text|message|review|comment|description|body)$/i.test(h.trim())) ||
            features.sort((a, b) => length(b) - length(a))[0],
        time: features.find(h => /^(date|time|timestamp|datetime)$/i.test(h.trim())) || '',
    };
}

export function describeLab({ headers, rows, task, target, text, time }) {
    const cluster = task === 'clustering';
    const series = task === 'time-series';
    const index = headers.indexOf(target);
    const values = rows.map(row => row[index]?.trim()).filter(Boolean);
    const counts = new Map();
    for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
    const min = Math.min(...counts.values());
    if (!cluster && index < 0) return { error: 'Select a target column.' };
    if (!headers.length || (!cluster && !series && headers.length < 2)) return { error: 'Add a feature column.' };
    if (cluster) {
        if (rows.length < 3) return { error: 'Silhouette needs at least three rows.' };
        return { start: 'K-means', reason: 'Scaled distances give a quick baseline for compact groups. Remove IDs and labels first.',
            alternative: 'Mini-batch K-means uses smaller updates for larger tables.', metric: 'Silhouette',
            evaluation: 'Compare cluster counts by silhouette (−1 to 1, higher is better). Check cluster sizes and stability; this is exploratory, not accuracy.' };
    }
    if (isLabel(task)) {
        if (counts.size < 2 || min < 2) return { error: 'Use at least two classes with two labeled examples each for a stratified holdout.' };
        if (task === 'text' && (!text || text === target || !headers.includes(text) || !rows.some(r => r[index]?.trim() && r[headers.indexOf(text)]?.trim()))) return { error: 'Choose a nonempty text feature distinct from the label.' };
        const imbalance = Math.max(...counts.values()) >= 3 * min;
        return { start: task === 'text' ? 'TF-IDF + logistic regression' : 'Logistic regression',
            reason: `${counts.size} classes · smallest class: ${min}. ${imbalance ? 'Uneven classes favor balanced weights.' : 'Balanced weights give each class equal influence.'} ${task === 'text' ? 'Character fragments work with short messages and spelling variations.' : 'A regularized linear baseline keeps one-hot features manageable.'}`,
            alternative: task === 'text' ? 'Linear SVM compares a margin-based decision boundary on sparse text.' : 'Random forest can capture interactions a linear model misses.',
            metric: 'Macro F1', evaluation: 'Maximize macro F1 (0–1). Inspect accuracy, per-class precision, recall and the confusion matrix on the stratified holdout.',
            warning: min < 3 ? 'Too few examples for stratified CV after splitting. Only the starting model will run.' : '' };
    }
    if (values.length < (series ? 6 : 4) || values.some(v => !Number.isFinite(Number(v)))) return { error: `Choose a numeric target with at least ${series ? 6 : 4} finite values.` };
    return { start: series ? 'Lagged ridge regression' : 'Ridge regression',
        reason: series ? `Forecast one observation ahead using only the previous observed value, ${time ? `ordered by ${time}` : 'in CSV order'}. Use one regularly spaced series.` : `Regularization limits unstable weights across correlated features in ${values.length} labeled rows.`,
        alternative: 'Random forest tests nonlinear effects without assuming a straight line.', metric: 'MAE',
        evaluation: `Minimize mean absolute error in target units. RMSE emphasizes larger misses; R² compares against the mean. ${series ? 'Expanding windows precede a final chronological holdout. Compare with repeating the last observation.' : 'Use shuffled folds and a separate random holdout for independent observations.'}` };
}

export function optimize(task, train, validation) {
    const cluster = task === 'clustering';
    const loss = !cluster && !isLabel(task);
    const scores = [train, validation].map(v => String(v ?? '').trim());
    if (scores.includes('')) return 'Enter both scores from the same run. Use validation, not final test scores.';
    const [a, b] = scores.map(Number);
    if ([a, b].some(n => !Number.isFinite(n) || n < (cluster ? -1 : 0) || (!loss && n > 1))) return loss ? 'Use nonnegative errors.' : `Use scores from ${cluster ? '−1' : '0'} to 1.`;
    if (cluster && b < 0.25) return 'Weak separation: inspect feature scales, remove IDs, and compare other cluster counts before trusting groups.';
    if (loss ? b > a * 1.25 : a - b > 0.1) return cluster ? 'Unstable groups: try fewer clusters and repeat across seeds.' : `Possible overfitting: ${loss ? 'increase ridge alpha' : 'reduce C or raise alpha'}, constrain tree depth where applicable and check for split drift.`;
    if (loss ? a > b * 1.25 : b - a > 0.1) return 'Validation looks easier than training. Check duplicates, target leakage and whether the split reflects deployment.';
    if (!loss && !cluster && b < 0.6) return 'Possible underfitting: inspect minority-class recall, add informative features and test a larger C or smaller alpha.';
    if (task === 'time-series') return 'Compare MAE with persistence across time windows. Test seasonal lags using only observations available at prediction time.';
    if (loss) return 'Compare MAE with a training-median baseline and your error budget. Inspect large residuals before adding complexity.';
    return cluster ? 'Repeat with different seeds and check whether each group is useful.' : 'Check per-class errors and fold variation. Keep the simpler model if gains are inconsistent.';
}

const tabular = `def preprocess(frame):
    # Infer the schema on this training fold, never on validation or test rows.
    numeric = [c for c in frame if frame[c].notna().any() and
               np.isfinite(pd.to_numeric(frame[c].dropna(), errors="coerce")).all()]
    categorical = [c for c in frame if c not in numeric]
    numbers = Pipeline([("parse", FunctionTransformer(pd.DataFrame.apply,
                            kw_args={"func": pd.to_numeric, "errors": "coerce"})),
                        ("fill", SimpleImputer(strategy="median", keep_empty_features=True)),
                        ("scale", StandardScaler())])
    categories = Pipeline([("fill", SimpleImputer(strategy="constant", fill_value="(missing)", keep_empty_features=True)),
                           ("encode", OneHotEncoder(handle_unknown="ignore", max_categories=100))])
    return ColumnTransformer([("numbers", numbers, numeric), ("categories", categories, categorical)])`;

const groups = `# Exploratory tuning: use validation folds when there is room for distinct groups.
folds = list(KFold(3, shuffle=True, random_state=42).split(X)) if len(X) >= 15 else []
if not folds:
    print("Small dataset: reporting in-sample silhouette only")
    folds = [(np.arange(len(X)), np.arange(len(X)))]


def build(frame, method, k):
    return Pipeline([("prep", preprocess(frame)),
                     ("model", method(n_clusters=k, random_state=42, n_init=5))])


results = []
for method in (KMeans, MiniBatchKMeans):
    for k in range(2, min(6, len(X), min(len(v) for _, v in folds))):
        scores, training = [], []
        for tr, va in folds:
            train, valid = X.iloc[tr], X.iloc[va]
            candidate = build(train, method, k).fit(train)
            for part, bucket in ((train, training), (valid, scores)):
                if len(part) > 2000:
                    part = part.sample(2000, random_state=42)
                labels = candidate.predict(part)
                if 1 < len(set(labels)) < len(part):
                    bucket.append(silhouette_score(candidate[:-1].transform(part), labels))
        if len(scores) == len(training) == len(folds):
            print(method.__name__, k, "silhouette train", np.mean(training),
                  "validation" if len(folds) > 1 else "in-sample", np.mean(scores))
            results.append((np.mean(scores), method, k))
if not results:
    raise ValueError("No valid silhouette. Check for constant features or collect more varied rows.")
_, method, k = max(results, key=lambda item: item[0])
best = build(X, method, k).fit(X)
print("Selected", method.__name__, k, "cluster sizes", np.bincount(best.predict(X)))`;

function supervised(task) {
    const label = isLabel(task);
    const series = task === 'time-series';
    const forest = label ? 'RandomForestClassifier(class_weight="balanced", random_state=42)' : 'RandomForestRegressor(random_state=42)';
    const split = label ? `counts = y.value_counts()
if len(counts) < 2 or counts.min() < 2:
    raise ValueError("Need at least two classes with two rows each")
# Reserve at least one example per class on each side, even with severe imbalance.
rng = np.random.default_rng(42)
test = np.concatenate([rng.choice(group.index, max(1, round(len(group) * 0.2)), replace=False)
                       for _, group in y.groupby(y)])
train = X.index.difference(test)
n = min(5, int(y.loc[train].value_counts().min()))
cv = StratifiedKFold(n, shuffle=True, random_state=42) if n >= 2 else None` : series ? `cut = len(X) - max(1, int(np.ceil(len(X) * 0.2)))
train, test = X.index[:cut], X.index[cut:]
cv = TimeSeriesSplit(n_splits=min(5, len(train) - 1))` : `train, test = train_test_split(X.index, test_size=0.2, random_state=42)
cv = KFold(min(5, len(train)), shuffle=True, random_state=42)`;
    return `${split}
X_train, y_train = X.loc[train], y.loc[train]
X_test, y_test = X.loc[test], y.loc[test]

# Compare on identical folds. Each fit includes a fresh preprocessing pipeline.
${label ? `# Newer sklearn versions name the penalty alpha instead of inverse strength C.
penalties = [{"alpha": a} if "alpha" in LogisticRegression().get_params() else {"C": 1/a}
             for a in (1, 0.1, 10)]
` : ''}models = [
    ${label ? 'LogisticRegression(class_weight="balanced", max_iter=2000, **params) for params in penalties' : 'Ridge(alpha=a, solver="lsqr") for a in (1, 0.1, 10)'}
] + [
    ${task === 'text' ? 'LinearSVC(C=c, class_weight="balanced", random_state=42) for c in (0.1, 1)' : forest.replace('random_state', 'max_depth=d, random_state') + ' for d in (4, None)'}
]


def fit(frame, labels, model):
    return Pipeline([("prep", preprocess(frame)), ("model", clone(model))]).fit(frame, labels)


def score(actual, pred):
    return ${label ? 'f1_score(actual, pred, average="macro", zero_division=0)' : 'mean_absolute_error(actual, pred)'}


chosen = models[0]
if cv is None:
    print("Skipping comparison and tuning: insufficient class support for CV")
else:
    folds = list(cv.split(X_train, y_train))
    results = []
    for model in models:
        training, validation = [], []
        for tr, va in folds:
            candidate = fit(X_train.iloc[tr], y_train.iloc[tr], model)
            training.append(score(y_train.iloc[tr], candidate.predict(X_train.iloc[tr])))
            validation.append(score(y_train.iloc[va], candidate.predict(X_train.iloc[va])))
        print(model, "${label ? 'Macro F1' : 'MAE'} train", np.mean(training), "validation", np.mean(validation), "std", np.std(validation))
        results.append((np.mean(validation), model))
    chosen = ${label ? 'max' : 'min'}(results, key=lambda item: item[0])[1]

# Evaluate the selected pipeline once on untouched observations.
best = fit(X_train, y_train, chosen)
pred = best.predict(X_test)
print("Selected", chosen)
${label ? `print("Test macro F1", score(y_test, pred), "accuracy", accuracy_score(y_test, pred))
print(classification_report(y_test, pred, zero_division=0))
print("Confusion matrix", best.classes_, confusion_matrix(y_test, pred, labels=best.classes_))` : `print("Test MAE", score(y_test, pred), "RMSE", np.sqrt(mean_squared_error(y_test, pred)))
if len(y_test) > 1:
    print("R2", r2_score(y_test, pred))
print("Baseline MAE", score(y_test, ${series ? 'X_test["lag_1"]' : 'np.full(len(y_test), y_train.median())'}))`}`;
}

export function pythonFor({ headers, filename, task, target, text, time }) {
    const cluster = task === 'clustering';
    const series = task === 'time-series';
    const language = task === 'text';
    const features = headers.filter(h => cluster || h !== target);
    const frame = `X = df[${quote(features)}].astype(object)`;
    const data = cluster ? frame : `target = ${quote(target)}
df = df.dropna(subset=[target]).copy()
${isLabel(task) ? 'y = df[target].astype(str)' : `y = pd.to_numeric(df[target], errors="raise").astype(float)
if len(y) < ${series ? 6 : 4} or not np.isfinite(y).all():
    raise ValueError("Need more finite numeric labels")`}
${series ? `${time ? `order = df[${quote(time)}]
if order.isna().any():
    raise ValueError("Missing time values")
try:
    order = pd.to_numeric(order)
except ValueError:
    order = pd.to_datetime(order, utc=True, errors="raise")
if order.duplicated().any():
    raise ValueError("Use unique times for a single series")
y = y.loc[order.sort_values().index]` : '# CSV must already be ordered oldest to newest.'}
# Rolling one-step predictions: the actual previous observation is known.
X = y.shift(1).to_frame("lag_1").iloc[1:]
y = y.iloc[1:]` : language ? `X = df[${quote(text)}].fillna("(missing)")` : frame}`;
    return `# Run from the CSV directory. Install: ${install}
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline
${cluster ? `from sklearn.cluster import KMeans, MiniBatchKMeans
from sklearn.metrics import silhouette_score
from sklearn.model_selection import KFold` : `from sklearn.base import clone
from sklearn.model_selection import ${series ? 'TimeSeriesSplit' : isLabel(task) ? 'StratifiedKFold' : 'train_test_split, KFold'}
${isLabel(task) ? `from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
${language ? 'from sklearn.svm import LinearSVC' : 'from sklearn.ensemble import RandomForestClassifier'}` : `from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score`}`}
${language ? 'from sklearn.feature_extraction.text import TfidfVectorizer' : `from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler`}

path = Path(${quote(filename || 'data.csv')}).name
df = pd.read_csv(Path(path), dtype=str, keep_default_na=False, encoding="utf-8-sig")
df = df.apply(lambda col: col.str.strip()).replace("", np.nan)
${data}


${language ? `def preprocess(frame):
    return TfidfVectorizer(analyzer="char", ngram_range=(1, 3), max_features=30000)` : tabular}


${cluster ? groups : supervised(task)}
joblib.dump(best, "model.joblib")
print("Saved model.joblib")
`;
}

export function notebookFor(python) {
    return JSON.stringify({ nbformat: 4, nbformat_minor: 4,
        metadata: { kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' } },
        cells: [
            { cell_type: 'markdown', metadata: {}, source: `Run beside the original CSV. Install in your kernel first: \`${install}\`. Running replaces model.joblib.` },
            { cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source: python },
        ] }, null, 2);
}
