import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import styles from "./record.module.css";

/** What a tap on a day's line does. The whole line is the button, so this is only drawn. */
export const Toggle = () => (
  <i className={`${pill.pill} ${pill.small} ${styles.toggle}`}>
    <span>Show</span>
    <span>Hide</span>
    <Icon name="down" size={15} />
  </i>
);
