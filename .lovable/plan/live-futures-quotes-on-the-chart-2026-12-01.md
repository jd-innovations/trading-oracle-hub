# Live futures quotes on the chart

- Add a server function that reads the latest Schwab quote for `/ES` or `/NQ`, returning only price, bid/ask, and quote timing.
- Poll quotes every three seconds while the page is visible, pausing hidden tabs and preventing overlapping requests.
- Merge each quote into the current one-minute candle, then resample normally so every chart timeframe updates without rebuilding or resetting zoom.
- Show the live quote price and quote age in the chart header; retain historical candles if a quote request fails.
- Verify quote retrieval, candle merging, type checking, and the live chart in a desktop and mobile browser.

## Technical notes

The implementation stays within the existing Schwab server helpers, `useEsFeed`, and `EsChartPanel`. Schwab credentials remain server-side, and the existing 60-second history refresh remains the source of completed bars.
