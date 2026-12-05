"use client";

import { useEffect } from "react";
import { initHome } from "@/lib/home/init";

/** Starts the homepage's 3D still life and scroll choreography, and tears it down on unmount. */
export function HomeExperience() {
  useEffect(() => initHome(), []);
  return null;
}
