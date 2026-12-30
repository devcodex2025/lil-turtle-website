"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { fetchTokenInfo, TokenInfo } from "@/services/tokenData";

export default function PriceWidget() {
    const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);

    useEffect(() => {
        const loadData = async () => {
            const info = await fetchTokenInfo();
            if (info) setTokenInfo(info);
        };
        loadData();
        const interval = setInterval(loadData, 60000); // Update every minute
        return () => clearInterval(interval);
    }, []);

    const formatPrice = (price: string) => {
        const p = parseFloat(price);
        if (p < 0.0001) return `$${p.toFixed(8)}`;
        return `$${p.toFixed(6)}`;
    };

    if (!tokenInfo) return null;
    const change = tokenInfo.priceChange24h;

    return (
        <Link href="/buy" className="flex items-center gap-2 border-l border-white/20 pl-3 font-semibold text-white tabular-nums hover:underline">
            <span className="sr-only">{tokenInfo.symbol} price</span>
            {formatPrice(tokenInfo.price)}
            <span className={change >= 0 ? "text-primary-green" : "text-red-400"}>
                {change > 0 ? "+" : ""}{change.toFixed(2)}%
            </span>
            <span className="text-xs font-normal text-gray-400">24h</span>
        </Link>
    );
}
