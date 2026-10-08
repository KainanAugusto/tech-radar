import { MethodologyToc } from '@/components/data/methodology-toc';
import { RadarScene } from '@/components/radar/radar-scene';
import { getStats, getTrending } from '@/lib/api';

export const metadata = {
  title: 'Methodology · Tech Radar',
};

export default async function MethodologyPage() {
  const [stats, trending] = await Promise.all([getStats(), getTrending(30, 30)]);

  return (
    <div className="relative mx-auto max-w-5xl px-4 py-10">
      <div className="scroll-progress" aria-hidden="true" />
      <RadarScene repos={trending} variant="ambient" />

      <header className="max-w-2xl border-b border-border pb-8">
        <h1 className="font-display text-4xl">Methodology</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The available dataset tracks {stats.reposTracked} repositories across {stats.languagesTracked} languages, with{' '}
          {stats.collectionDays} distinct collection days across a {stats.historySpanDays}-day span. This page explains
          exactly how the Growth Score works — and what the data underneath it can&apos;t tell you.
        </p>
      </header>

      <div className="mt-10 flex gap-10">
        <MethodologyToc />

        <article className="min-w-0 max-w-2xl space-y-14">
          <section id="why-not-percent">
            <h2 className="font-display text-2xl">Why not raw percent</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                Raw percentage growth breaks a ranking in both directions. A repo going from 100 to 500 stars is
                &quot;+400%&quot; — technically true, and useless: a project going from 2 to 10 stars would rank the
                same way. Raw absolute growth breaks it the other way: only repos with tens of thousands of stars would
                ever show up, and the ranking becomes &quot;the most famous projects,&quot; which is exactly what this
                product isn&apos;t trying to be.
              </p>
              <p>
                Instead, every rate is <strong className="text-foreground">damped</strong>: a constant{' '}
                <code className="font-data text-xs">K</code> in the denominator acts as an &quot;imaginary starting
                audience&quot; — until a project has roughly <code className="font-data text-xs">K</code> stars,
                it&apos;s treated as if it were bigger than it is. This removes the infinite leverage of small numbers
                without erasing the merit of growing fast.
              </p>
              <pre className="overflow-x-auto border border-border bg-card p-3 font-data text-xs">
                rate(before, after, K) = (after − before) / (before + K)
              </pre>
              <p>Reference constants, chosen from where variance in the raw data stops being noise:</p>
              <ul className="list-inside list-disc space-y-1">
                <li>
                  <code className="font-data text-xs">K_stars = 500</code> — below ~500 stars, a single front-page post
                  can move the needle more than actual growth does.
                </li>
                <li>
                  <code className="font-data text-xs">K_forks = 50</code> — forks happen roughly an order of magnitude
                  less often than stars.
                </li>
                <li>
                  <code className="font-data text-xs">K_contributors = 10</code> — contributor counts live in the tens,
                  not the thousands.
                </li>
              </ul>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse font-data text-xs">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground">
                      <th className="py-1.5 pr-4 font-normal">Case</th>
                      <th className="py-1.5 pr-4 font-normal">Raw %</th>
                      <th className="py-1.5 font-normal">Damped rate (K=500)</th>
                    </tr>
                  </thead>
                  <tbody className="text-foreground">
                    <tr className="border-b border-border/60">
                      <td className="py-1.5 pr-4">100 → 500</td>
                      <td className="py-1.5 pr-4">+400%</td>
                      <td className="py-1.5">0.6667</td>
                    </tr>
                    <tr className="border-b border-border/60">
                      <td className="py-1.5 pr-4">10,000 → 12,000</td>
                      <td className="py-1.5 pr-4">+20%</td>
                      <td className="py-1.5">0.1905</td>
                    </tr>
                    <tr className="border-b border-border/60">
                      <td className="py-1.5 pr-4">5,000 → 5,400</td>
                      <td className="py-1.5 pr-4">+8%</td>
                      <td className="py-1.5">0.0727</td>
                    </tr>
                    <tr className="border-b border-border/60">
                      <td className="py-1.5 pr-4">30,000 → 30,900 (a real good month, large repo)</td>
                      <td className="py-1.5 pr-4">+3%</td>
                      <td className="py-1.5">0.0295</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-4">100 → 105</td>
                      <td className="py-1.5 pr-4">+5%</td>
                      <td className="py-1.5">0.0083</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                The small rocket still beats the giant — by roughly 3.5×, not 20× like raw percent would suggest. And{' '}
                <code className="font-data text-xs">100 → 105</code> correctly lands last, which a naive +5% figure
                would hide.
              </p>
            </div>
          </section>

          <section id="percentile-ranking">
            <h2 className="font-display text-2xl">Percentile ranking</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                Damped rates land somewhere between roughly 0.008 and 0.7 — not a useful scale for a progress bar. So
                every component is converted into a percentile within the tracked set: the share of tracked repos with a
                strictly lower rate. Ties share a percentile, and a set of size 1 always resolves to 50 (there&apos;s
                nothing to compare against).
              </p>
              <p>
                This is a product decision as much as a mathematical one: real growth for established projects clusters
                at 1–5% a month. On a linear scale, every bar would sit near zero and the page would communicate
                nothing. Percentile ranking guarantees the score always spans 0–100 and stays legible — but it means{' '}
                <strong className="text-foreground">
                  a score of 90 means &quot;grows faster than 90% of tracked projects,&quot; not &quot;grew 90%.&quot;
                </strong>{' '}
                It is relative to the set Tech Radar tracks, never an absolute figure.
              </p>
            </div>
          </section>

          <section id="window-and-history">
            <h2 className="font-display text-2xl">Window resolution &amp; history quality</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                The collector can miss a day — a cron failure, a server restart, a gap. So a growth window is never
                &quot;today minus 30 days,&quot; taken literally. Instead, Tech Radar finds the most recent snapshot,
                then the most recent snapshot at or before that date minus the window, and reports the actual number of
                days between them. If that span stretches past 1.5× the requested window, the comparison is dropped
                rather than mislabeled — a 60-day gap is never presented as a 30-day trend.
              </p>
              <p>How much history a repo has determines what the UI is allowed to show:</p>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse font-data text-xs">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground">
                      <th className="py-1.5 pr-4 font-normal">Days tracked</th>
                      <th className="py-1.5 pr-4 font-normal">Status</th>
                      <th className="py-1.5 font-normal">What&apos;s shown</th>
                    </tr>
                  </thead>
                  <tbody className="text-foreground">
                    <tr className="border-b border-border/60">
                      <td className="py-1.5 pr-4">&lt; 7</td>
                      <td className="py-1.5 pr-4">Building</td>
                      <td className="py-1.5">No score yet</td>
                    </tr>
                    <tr className="border-b border-border/60">
                      <td className="py-1.5 pr-4">7–29</td>
                      <td className="py-1.5 pr-4">Partial</td>
                      <td className="py-1.5">7-day score, no momentum</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-4">≥ 30</td>
                      <td className="py-1.5 pr-4">Full</td>
                      <td className="py-1.5">30-day score + momentum</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Most repos on launch day sit in Building or Partial. That&apos;s the expected state of the product, not
                an error condition — it&apos;s why so many numbers on this site show a dash instead of a zero.
              </p>
            </div>
          </section>

          <section id="growth-score">
            <h2 className="font-display text-2xl">Growth Score</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>The primary number, 0–100, is a weighted blend of four percentile components:</p>
              <ul className="list-inside list-disc space-y-1">
                <li>Stars — 50%, the only signal with recoverable history and the hardest to inflate by accident.</li>
                <li>Forks — 20%.</li>
                <li>
                  Activity — 20%, commits in the last 30 days ranked directly as a level, not a rate. Known bias:
                  monorepos and bot-driven commit projects skew high here.
                </li>
                <li>
                  Contributors — 10%, weighted lowest because GitHub&apos;s contributor count is itself an
                  approximation.
                </li>
              </ul>
              <p>
                When a component is unavailable — no fork history yet, say — it doesn&apos;t zero out the score. The
                remaining weights renormalize proportionally, which is what lets the product work on day one: star
                history can come from backfill while the other components fill in as the daily collector accumulates
                days.
              </p>
              <p>The score is null below 7 days of history, full stop — there&apos;s nothing honest to show yet.</p>
            </div>
          </section>

          <section id="momentum">
            <h2 className="font-display text-2xl">Momentum</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                Growth answers &quot;did it grow?&quot; Momentum answers the more interesting question:{' '}
                <strong className="text-foreground">is it accelerating right now?</strong> It compares the last 7
                days&apos; rate, projected to a monthly scale, against the trailing 30-day rate. Positive means
                accelerating; negative means cooling off — the one place in this product where a negative number is a
                normal, expected reading rather than a red flag.
              </p>
              <p>
                Momentum requires a full 30 days of history. There is no partial momentum — comparing 7 days against 12
                doesn&apos;t mean anything, so it simply isn&apos;t shown until then.
              </p>
            </div>
          </section>

          <section id="hidden-gems">
            <h2 className="font-display text-2xl">Hidden Gems</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                Projects with real momentum that haven&apos;t been widely discovered yet. Eligibility requires all of:
              </p>
              <ul className="list-inside list-disc space-y-1">
                <li>200–8,000 stars — below 200 is noise, above 8,000 it&apos;s not exactly hidden anymore.</li>
                <li>Pushed to within the last 30 days, active, not archived.</li>
                <li>At least 14 days of tracked history, with a computed growth score.</li>
              </ul>
              <p>
                Among eligible repos, the score blends growth with an &quot;under the radar&quot; bonus — the lower a
                repo&apos;s star percentile within the eligible set, the bigger the bonus:
              </p>
              <pre className="overflow-x-auto border border-border bg-card p-3 font-data text-xs">
                hiddenGemScore = round(0.6 × growthScore + 0.4 × (100 − starsPercentile))
              </pre>
              <p>
                This section depends entirely on the weekly discovery job — hand-curating &quot;small-looking&quot;
                projects was tried and measured: of 45 manually picked candidates, exactly one fell inside the
                eligibility window. A project you already recognize by name usually isn&apos;t hidden. Expect this
                section to stay empty for the first couple of weeks after launch.
              </p>
            </div>
          </section>

          <section id="listing-rules">
            <h2 className="font-display text-2xl">Listing rules</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">Trending</strong> excludes archived repos and anything still in the
                Building phase, then sorts by growth score, absolute star delta, and star count, in that order — stable
                enough that the ranking doesn&apos;t reshuffle wildly between daily collections.
              </p>
              <p>
                <strong className="text-foreground">Languages</strong> only lists a language once at least 3 tracked
                repos use it as their primary language, and reports the median (not average) growth and star change —
                one outlier shouldn&apos;t hijack an entire language&apos;s bar. This measures Tech Radar&apos;s
                curation, not the size of a language&apos;s real-world ecosystem.
              </p>
            </div>
          </section>

          <section id="recomputation">
            <h2 className="font-display text-2xl">Recomputation</h2>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>
                Because scoring is percentile-based, there is no such thing as computing one repo&apos;s score in
                isolation — every score depends on where the whole tracked set stands that day. After each daily
                collection, Tech Radar recomputes every repo&apos;s metrics together, in a single transaction, so the
                API never serves a ranking that&apos;s half-updated.
              </p>
              <p>
                The scoring engine itself is a pure function — repos and snapshots in, metrics out, no database, no
                network, no system clock. That&apos;s what makes it possible to test exhaustively, and it&apos;s where
                this product&apos;s test suite is deliberately the densest.
              </p>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
