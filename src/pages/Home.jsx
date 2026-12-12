import React from "react";
import { useLiveNetwork } from "../chain/liveStore";
import HeroSection from "./home/HeroSection";
import PillarsSection from "./home/PillarsSection";
import CompanionSection from "./home/CompanionSection";
import PrivacyLensSection from "./home/PrivacyLensSection";
import GetAppSection from "./home/GetAppSection";
import styles from "./Home.module.css";

export default function Home() {
  const net = useLiveNetwork();

  return (
    <div className={styles.page}>
      <HeroSection net={net} />
      <PillarsSection net={net} />
      <CompanionSection net={net} />
      <PrivacyLensSection />
      <GetAppSection />
    </div>
  );
}
