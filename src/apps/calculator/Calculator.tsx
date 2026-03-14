import { useState, useCallback } from 'react'
import styles from './Calculator.module.css'

export function Calculator() {
  const [buyPrice, setBuyPrice] = useState('')
  const [sellPrice, setSellPrice] = useState('')
  const [shippingCost, setShippingCost] = useState('')

  const buy = Number(buyPrice) || 0
  const sell = Number(sellPrice) || 0
  const ship = Number(shippingCost) || 0

  const grossProfit = sell - buy - ship
  const marginPct = sell > 0 ? (grossProfit / sell) * 100 : 0
  const roiPct = buy + ship > 0 ? (grossProfit / (buy + ship)) * 100 : 0

  const formatNum = useCallback((val: number, decimals = 2) => {
    return val.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  }, [])

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Profit Calculator</h3>

      <div className={styles.inputGroup}>
        <label className={styles.label}>Buy Price</label>
        <div className={styles.inputWrap}>
          <span className={styles.dollar}>$</span>
          <input
            type="number"
            className={styles.input}
            value={buyPrice}
            onChange={(e) => setBuyPrice(e.target.value)}
            placeholder="0"
          />
        </div>
      </div>

      <div className={styles.inputGroup}>
        <label className={styles.label}>Sell Price</label>
        <div className={styles.inputWrap}>
          <span className={styles.dollar}>$</span>
          <input
            type="number"
            className={styles.input}
            value={sellPrice}
            onChange={(e) => setSellPrice(e.target.value)}
            placeholder="0"
          />
        </div>
      </div>

      <div className={styles.inputGroup}>
        <label className={styles.label}>Shipping Cost</label>
        <div className={styles.inputWrap}>
          <span className={styles.dollar}>$</span>
          <input
            type="number"
            className={styles.input}
            value={shippingCost}
            onChange={(e) => setShippingCost(e.target.value)}
            placeholder="0"
          />
        </div>
      </div>

      <div className={styles.divider} />

      <div className={styles.results}>
        <div className={styles.resultRow}>
          <span className={styles.resultLabel}>Gross Profit</span>
          <span
            className={styles.resultValue}
            style={{ color: grossProfit >= 0 ? '#2e8b57' : '#c0392b' }}
          >
            ${formatNum(grossProfit)}
          </span>
        </div>
        <div className={styles.resultRow}>
          <span className={styles.resultLabel}>Margin</span>
          <span
            className={styles.resultValue}
            style={{ color: marginPct >= 0 ? '#2e8b57' : '#c0392b' }}
          >
            {formatNum(marginPct)}%
          </span>
        </div>
        <div className={styles.resultRow}>
          <span className={styles.resultLabel}>ROI</span>
          <span
            className={styles.resultValue}
            style={{ color: roiPct >= 0 ? '#2e8b57' : '#c0392b' }}
          >
            {formatNum(roiPct)}%
          </span>
        </div>
      </div>
    </div>
  )
}
