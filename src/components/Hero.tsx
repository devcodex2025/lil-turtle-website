import PriceWidget from "./PriceWidget";
import Ribbons from "./Ribbons";
import HeroClient from "./HeroClient";
import TokenAddress from "./TokenAddress";
import { TOKEN_ADDRESS } from "@/services/tokenData";

export default function Hero() {
    return (
        <section id="home" className="relative isolate flex min-h-svh items-center overflow-hidden pt-24 pb-14 lg:pt-28 lg:pb-16">
            <Ribbons />
            <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-4 px-5 sm:px-6 lg:grid-cols-2 lg:gap-10">
                <div className="relative z-10 text-center lg:text-left">
                    <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-primary-green sm:text-sm">
                        <svg aria-hidden="true" viewBox="0 0 24 20" className="w-5 fill-current">
                            <path d="M4 0h20l-4 4H0zm-4 8h20l4 4H4zm4 8h20l-4 4H0z" />
                        </svg>
                        Community token on Solana
                    </p>
                    <h1 className="mt-5 text-[clamp(4rem,18vw,7rem)] leading-[0.88] font-black tracking-[-0.035em] lg:text-[clamp(6rem,10vw,8.5rem)]">
                        $LIL<br />
                        <span className="text-gradient-gold">TURTLE</span>
                    </h1>
                    <p className="mx-auto mt-6 max-w-sm text-lg leading-snug text-gray-300 sm:text-xl lg:mx-0">
                        Meet the little turtle behind the token and race through the jungle in Turbo Shell.
                    </p>
                    <div className="mt-7 flex flex-wrap justify-center gap-3 font-bold sm:text-lg lg:justify-start">
                        <a
                            href={`https://pump.fun/coin/${TOKEN_ADDRESS}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl bg-primary-green px-5 py-3.5 text-black transition-colors hover:bg-white sm:px-7"
                        >
                            Buy Token
                            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M4 16 16 4M4 4h12v12" />
                            </svg>
                        </a>
                        <a href="#game" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-3.5 transition-colors hover:border-primary-green hover:text-primary-green sm:px-7">
                            <svg aria-hidden="true" width="15" height="16" viewBox="0 0 15 16" fill="currentColor">
                                <path d="M2 1 14 8 2 15Z" />
                            </svg>
                            Turbo Shell
                        </a>
                    </div>
                    <div className="mt-5 hidden items-center gap-3 text-sm text-gray-400 lg:flex">
                        Contract <TokenAddress />
                        <PriceWidget />
                    </div>
                </div>
                <HeroClient />
            </div>
        </section>
    );
}
