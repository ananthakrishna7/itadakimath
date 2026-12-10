# Multilingual strategy

## Principles

1. **Locale is independent of market** ([MARKETS.md](MARKETS.md)). Users choose an app language
   regardless of device language or country.
2. **EN and JA are complete at launch.** Other locales are added from community contributions,
   with no core changes.
3. **Food names are data, not translations.** Ingredients have aliases per locale, plus personal
   aliases learned from corrections. Direct machine translation of food names is never trusted.

## Launch locales

| Locale | Status |
|---|---|
| `en` | Complete (fallback for missing keys) |
| `ja` | Complete; reviewed by a native speaker before each release |
| `ta`, `hi`, others | Community contributions, P1 onwards; required for the later India market pack |

## UI localization

- All strings are message keys in `packages/i18n/locales/<locale>.json`, using ICU MessageFormat (plurals, select).
- Server errors return a stable `code` + `params`; clients render the localized message.
- `Intl` APIs handle dates, numbers and currency; the market controls the currency and units, the locale controls formatting.
- Japanese typography: no forced italics, appropriate line height, no word-splitting inside kana runs, and `lang="ja"` set on content.
- Mixed content (an English UI showing Japanese receipt lines) keeps the original text visible next to the matched name.

## Food search across languages

- **Normalisation:** Unicode NFKC, full-width/half-width folding (ｷｬﾍﾞﾂ → キャベツ),
  hiragana↔katakana folding, lowercasing, optional romaji transliteration.
- **Indexes:** `pg_trgm` on `alias_normalized`; `pg_bigm` where available for Japanese n-grams.
- **Resolution order:** personal aliases → pack aliases → canonical names → fuzzy match.
- **Example:** "nasu", "なす", "ナス", "茄子", "eggplant", "brinjal" and "kathirikai" all resolve to the same ingredient.

## Voice

- **Input (P1):** on-device speech recognition through native modules (iOS Speech, Android
  SpeechRecognizer), with a server-side STT fallback through the AI provider. The transcript goes
  through the same parser as typed text.
- **Output (later):** platform text-to-speech for reading out recipe steps.

## Mixed-language input

The parser and assistant accept mixed input ("chicken salad と onigiri for lunch"). Prompts instruct
the model to:
- detect the languages used
- keep food names as written
- answer in the user's chosen locale

Fixture tests include EN, JA and mixed EN/JA samples; Tamil-English and Hindi-English fixtures
arrive with the India pack.

## Contributing a locale

1. Copy `packages/i18n/locales/en.json` to `<locale>.json` and translate.
2. Run `pnpm i18n:check` to report missing keys and invalid ICU syntax.
3. Optionally contribute ingredient aliases for that locale to relevant market packs.
4. Open a PR; a native-speaker review is requested before release.

## Risks

| Risk | Mitigation |
|---|---|
| Regional food names vary widely | Aliases + personal aliases from corrections |
| Receipt abbreviations (half-width katakana) | Market-pack rules + fixtures |
| Low-quality machine translation in the UI | Human-reviewed catalogs only; no runtime machine translation of the UI |
| Speech recognition struggles with mixed-language speech | Show the transcript for editing before parsing |
