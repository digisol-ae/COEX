import styles from './my-desk.module.css';

export { styles as deskStyles };

/**
 * A frosted glass panel. The blur comes from Tailwind's utilities because the build has dropped
 * hand-written backdrop-filter declarations (see globals.css, `.popup-glass`).
 */
export const glassPanel = `${styles.glass} backdrop-blur-xl backdrop-saturate-150`;
