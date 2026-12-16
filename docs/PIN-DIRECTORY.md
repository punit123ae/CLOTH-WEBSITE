# PIN directory reference

Bundled state/PIN pairs in `src/pin-directory.mjs` were extracted from the 20,144 CSV rows at https://github.com/bilal-webdev/india-postal-pincode-dataset/blob/105d24c80867c8a7121c140add8792165d0b7df5/csv/india-postal-lgd-mapping.csv. The source is a third-party MIT-licensed postal/LGD mapping, not a direct live India Post feed. Distinct (state, PIN) pairs were normalized to the 36 current state/UT labels and deduplicated: 18,890 pairs, 18,839 distinct PINs, 51 PINs with multiple state labels. These conflicts need explicit owner verification; even statewide coverage does not automatically allow them. Unknown or unlisted PINs fail closed. No ranges were invented. Directory completeness, accuracy and current carrier serviceability are not independently guaranteed; verify and update the snapshot from the official [Department of Posts directory](https://data.gov.in/catalog/all-india-pincode-directory-through-webservice) and your carrier before opening sales. No external API or new runtime dependency is used.

## Upstream license

# MIT License

Copyright (c) 2026 Bilal Shaikh

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

