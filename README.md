# Late Goal

Mobile web app (PWA) that estimates the probability of a late goal in live and upcoming matches of the European top-flight leagues, using data from API-Football.

- Your API key is stored only in your browser (localStorage), never in this repository.
- Add `#demo` to the URL to try it with sample data.
- Model: per-minute Poisson goal intensity, adjusted for score state, red cards, live xG and team late-goal tendencies. Estimates for analysis only.
