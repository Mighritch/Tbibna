export const toBool = (v) => {
  if (typeof v === "boolean") return v;
  const s = String(v).toLowerCase();
  return s === "vrai" || s === "true";
};

export const hasValue = (v) =>
  !(v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0));

export const toIndexes = (v) => (Array.isArray(v) ? v : [v]).map((i) => Number(i));

export const describeAnswer = (question, value) => {
  if (!hasValue(value)) return "Aucune réponse";
  if (question.type === "vf") return toBool(value) ? "Vrai" : "Faux";
  if (question.type === "choix") {
    return (
      toIndexes(value)
        .map((i) => question.options?.[i])
        .filter(Boolean)
        .join(" • ") || "Aucune réponse"
    );
  }
  return String(value);
};