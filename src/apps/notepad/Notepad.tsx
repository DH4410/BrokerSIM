import { useState, useEffect, useRef, useCallback } from 'react'
import styles from './Notepad.module.css'

const STORAGE_KEY = 'brokersim-notepad'

export function Notepad() {
  const [text, setText] = useState('')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loaded = useRef(false)

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved !== null) {
      setText(saved)
    }
    loaded.current = true
  }, [])

  // Debounced save
  const handleChange = useCallback((value: string) => {
    setText(value)
    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }
    timerRef.current = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, value)
    }, 400)
  }, [])

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
      // Save final state on unmount
      if (loaded.current) {
        localStorage.setItem(STORAGE_KEY, text)
      }
    }
  }, [text])

  return (
    <div className={styles.container}>
      <textarea
        className={styles.editor}
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Start typing your notes..."
        spellCheck={false}
      />
    </div>
  )
}
