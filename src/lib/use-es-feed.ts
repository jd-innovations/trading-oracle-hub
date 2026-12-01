import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getSchwabHistory, getSchwabQuote, type SchwabQuote } from "./schwab.functions";

import {
  mergeQuoteIntoCandles,
  resampleCandles,
  type Candle,
} from "./chart-utils";
import type { Timeframe } from "@/components/charts/ChartToolbar";

const TF_MIN: Record<Timeframe, number> = {
  "2m": 2,
  "5m": 5,
  "15m": 15,
  "30m": 30,
  RTH: 2,
};

const QUOTE_POLL_MS = 3_000;

export type EsFeedSource = "schwab" | "mock";
export type EsLiveQuote = SchwabQuote & { receivedAt: number };

/**
 * Live ES/NQ futures feed via Schwab. One-minute history is refreshed every
 * minute, while fast quotes update the forming candle every three seconds.
 */
export function useEsFeed(timeframe: Timeframe, symbol = "/ES") {
  const [history, setHistory] = useState<{ symbol: string; candles: Candle[] }>({
    symbol,
    candles: [],
  });
  const [latestQuote, setLatestQuote] = useState<EsLiveQuote | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [isQuoteLive, setIsQuoteLive] = useState(false);
  const [source, setSource] = useState<EsFeedSource>("mock");
  const fetchHistory = useServerFn(getSchwabHistory);
  const fetchQuote = useServerFn(getSchwabQuote);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const pull = async () => {
      try {
        const r = await fetchHistory({
          data: { symbol, timeframe: "1m", lookbackDays: 5 },
        });
        if (cancelled) return;
        if (r.candles?.length) {
          setHistory({ symbol, candles: r.candles });
          setIsLive(true);
          setSource("schwab");
        } else {
          setIsLive(false);
          setSource("mock");
        }
      } catch {
        if (!cancelled) {
          setIsLive(false);
          setSource("mock");
        }
      }
    };

    void pull();
    timer = setInterval(pull, 60_000);
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [symbol, fetchHistory]);

  useEffect(() => {
    let disposed = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const schedule = () => {
      if (!disposed && document.visibilityState === "visible") {
        timer = setTimeout(poll, QUOTE_POLL_MS);
      }
    };

    const poll = async () => {
      if (disposed || running || document.visibilityState !== "visible") return;
      running = true;
      try {
        const r = await fetchQuote({ data: { symbol: symbol as "/ES" | "/NQ" } });
        if (disposed) return;
        if (r.quote) {
          setLatestQuote({ ...r.quote, receivedAt: Date.now() });
          setIsQuoteLive(true);
        } else {
          setIsQuoteLive(false);
        }
      } catch {
        if (!disposed) setIsQuoteLive(false);
      } finally {
        running = false;
        schedule();
      }
    };

    const onVisibilityChange = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (document.visibilityState === "visible") void poll();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    void poll();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [symbol, fetchQuote]);

  const history1m = history.symbol === symbol ? history.candles : [];
  const quote = latestQuote?.symbol === symbol ? latestQuote : null;
  const base1m = useMemo(
    () => (quote ? mergeQuoteIntoCandles(history1m, quote.price, quote.quoteTime) : history1m),
    [history1m, quote],
  );
  const minutes = TF_MIN[timeframe];
  const candles = useMemo(
    () => (minutes <= 1 ? base1m : resampleCandles(base1m, minutes)),
    [base1m, minutes],
  );

  return {
    candles,
    base1m,
    isLive,
    isQuoteLive: isQuoteLive && quote != null,
    quote,
    quoteUpdatedAt: quote?.receivedAt ?? null,
    source,
  };
}
