import styles from './HelpButton.module.css';

/**
 * US-27: Persistent floating help button.
 * Appears on every screen. Links to Manual & Release Notes.
 */
export default function HelpButton() {
  return (
    <a
      href="/help"
      className={styles.helpBtn}
      aria-label="Help — Manual and Release Notes"
      title="Help"
    >
      ?
    </a>
  );
}
