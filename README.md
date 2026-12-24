# RowCheck — Offline CSV & Excel Cleaner

Find messy data, compare changes side by side, and save a clean copy. Your files stay on your device.

**[Download for Windows](https://github.com/MengxiDai/rowcheck/releases/latest/download/RowCheck-0.2-Windows-x64.zip)**  ·  **[Download the offline HTML app](https://github.com/MengxiDai/rowcheck/releases/latest/download/RowCheck.html)**

![RowCheck highlighting inconsistent dates, customer names and duplicate transactions](preview.png)

## Try it in a minute

Open the built-in sample and select **Fix all**. Choose **Avery Chen**, confirm the duplicate, then select **Compare**. You should see 10 edited cells and 15 rows, down from 16. Undo any task before saving.

## 15 checks

| Action | What RowCheck checks |
| --- | --- |
| Auto-fix | Dates, amounts, whitespace, email domain case, full-width characters and boolean flags |
| Ask first | Conflicting names, duplicate rows, empty rows and missing-value markers |
| Flag for review | Ambiguous dates, invalid dates, unclear amounts, suspicious email formats and missing key fields |

Choose from six date and six amount formats. Export unresolved issues, a change log or a summary report. English and Simplified Chinese are supported.

## Run locally

Extract the Windows x64 ZIP and open **RowCheck.exe** with WebView2 and .NET Framework 4.8 installed. Or open **RowCheck.html** in Edge or Chrome to work on copies. No account or AI model required.

Supports UTF-8 CSV, TSV and XLSX up to 12 MB, 250 columns and 500,000 cells. For Excel, edits cover plain text on the first visible sheet only. Formulas, numeric cells and rows stay in place.
