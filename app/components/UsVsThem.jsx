/**
 * Price of the first variant, matching the default pack selected on the
 * product page. The product comes from the GraphQL loader, so no extra
 * Storefront API request is needed.
 *
 * @param {{variants?: {nodes?: Array<{price?: {amount?: string; currencyCode?: string}}>}} | null | undefined} product
 */
function getFirstVariantPrice(product) {
  const variant = product?.variants?.nodes?.[0];
  const amount = Number(variant?.price?.amount);

  if (!variant?.price?.amount || !Number.isFinite(amount)) {
    return null;
  }

  return {
    amount: variant.price.amount,
    currencyCode: variant.price.currencyCode,
  };
}

/**
 * @param {{amount: string; currencyCode?: string} | null} price
 */
function formatPrice(price) {
  if (!price) return null;

  const amount = Number(price.amount);
  if (!Number.isFinite(amount)) return null;

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: price.currencyCode || 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
}

const UsVsThem = ({product}) => {
  const price = getFirstVariantPrice(product);
  const formattedPrice = formatPrice(price);

  // "Others" is shown as 40% higher than the Daily Goli price.
  const competitorPrice = price
    ? {...price, amount: String(Number(price.amount) * 1.4)}
    : null;
  const formattedCompetitorPrice = formatPrice(competitorPrice);

  // One pack lasts 30 days (60 capsules at 2/day).
  const perDayPrice = price
    ? {...price, amount: String(Number(price.amount) / 30)}
    : null;
  const formattedPerDayPrice = formatPrice(perDayPrice);

  return (
    <>
      <div className='flex items-center justify-center w-full pb-20' id='comparison' >

        <div className="w-full md:w-[80%] mt-20 flex flex-col gap-8 px-6 md:px-0">
          <div className="flex flex-col items-center justify-center gap-3">
            <h2 className="text-3xl md:text-5xl font-lex-med text-(--color-primary) text-center leading-relaxed section-heading">
              Same price. Double the capsules. More ingredients. The choice is clear.
            </h2>
          </div>
          <div className="overflow-x-auto border border-(--bg-light) custom-scrollbar">
            <table className="w-full border-collapse min-w-[550px] md:min-w-full text-sm md:text-base">
              <thead>
                <tr className="bg-(--bg-light)">
                  <th className="p-4 md:p-6 text-left"></th>
                  <th className="text-(--color-primary) p-4 md:p-6 text-left font-lex-reg ">
                    Daily Goli MB-360
                  </th>
                  <th className="p-4 md:p-6 text-left font-lex-reg min-w-[120px]">Others</th>
                </tr>
              </thead>

              <tbody>
                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6 font-lex-reg">Price</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">
                    {formattedPrice ?? '—'} <span className="text-(--accent)/55">(60 capsules)</span>
                  </td>
                  <td className="p-4 md:p-6">
                    {formattedCompetitorPrice
                      ? `${formattedCompetitorPrice}+`
                      : '—'}
                  </td>
                </tr>

                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6">Capsules</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">60 Capsules</td>
                  <td className="p-4 md:p-6">30 Capsules</td>
                </tr>

                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6">Value/Day</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">
                    {formattedPerDayPrice ? `${formattedPerDayPrice}/day` : '—'}
                  </td>
                  <td className="p-4 md:p-6">₹33–₹100</td>
                </tr>

                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6">Berberine HCl</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">✓ 296mg</td>
                  <td className="p-4 md:p-6">✕ Usually Not</td>
                </tr>

                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6">Cissus Extract</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">✓ 296mg</td>
                  <td className="p-4 md:p-6">✕ Rarely</td>
                </tr>

                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6">Inulin Prebiotic</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">✓ 112mg</td>
                  <td className="p-4 md:p-6">✕ Rarely</td>
                </tr>

                <tr className="border-b border-(--bg-light)">
                  <td className="p-4 md:p-6">Total Ingredients</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">6 Active</td>
                  <td className="p-4 md:p-6">2–3 Ingredients</td>
                </tr>

                <tr>
                  <td className="p-4 md:p-6 rounded-bl-2xl">WHO-GMP Certified</td>
                  <td className="p-4 md:p-6 bg-(--color-primary) text-(--accent) font-lex-reg">✓ Yes</td>
                  <td className="p-4 md:p-6 rounded-br-2xl">Varies</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

    </>
  );
};

export default UsVsThem;
