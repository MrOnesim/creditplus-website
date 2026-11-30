import "@testing-library/jest-dom";

// Deterministic country detection across machines/CI:
// force a neutral locale so detectCountry() falls back to the app default (Spain).
const resolvedOptions = Intl.DateTimeFormat.prototype.resolvedOptions;
Intl.DateTimeFormat.prototype.resolvedOptions = function () {
  return { ...resolvedOptions.call(this), locale: "en-US" };
};
