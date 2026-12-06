"use client";

import { useSyncExternalStore } from "react";

import s from "./home.module.css";
import k from "./home-skeleton.module.css";

const SHADE_KEY = "ssd-home-shade";
const noSubscribe = () => () => {};

/**
 * Shown while the home page loads: the same shape as the real page (money strip, filters,
 * game list, My teams column), in this device's colour scheme, so nothing jumps when it arrives.
 */
export function HomeSkeleton() {
  const shade = useSyncExternalStore(
    noSubscribe,
    () => (window.localStorage.getItem(SHADE_KEY) === "navy" ? "navy" : "blue"),
    () => "blue"
  );
  return (
    <div aria-busy="true" aria-label="Loading games" className={`${s.page} ${s[`theme_${shade}`]}`}>
      <div className={k.strip}>
        {Array.from({ length: 9 }, (_, i) => (
          <i className={`${k.bone} ${k.cell}`} key={i} />
        ))}
        <i className={`${k.bone} ${k.clock}`} />
      </div>
      <div className={k.layout}>
        <div>
          <div className={k.filters}>
            {[96, 110, 116, 112].map((w, i) => (
              <i className={`${k.bone} ${k.filter}`} key={i} style={{ width: w }} />
            ))}
          </div>
          {[3, 6, 2].map((rows, block) => (
            <div key={block}>
              <i className={`${k.bone} ${k.heading}`} />
              <div className={k.board}>
                {Array.from({ length: rows }, (_, i) => (
                  <div className={k.row} key={i}>
                    <i className={`${k.bone} ${k.time}`} />
                    <i className={`${k.bone} ${k.badge}`} />
                    <span className={k.match}>
                      <i className={k.bone} />
                      <i className={k.bone} />
                    </span>
                    <i className={`${k.bone} ${k.chips}`} />
                    <i className={`${k.bone} ${k.edge}`} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={k.side}>
          <i className={`${k.bone} ${k.heading}`} />
          <div className={k.board}>
            {Array.from({ length: 8 }, (_, i) => (
              <div className={k.mini} key={i}>
                <i className={`${k.bone} ${k.logo}`} />
                <span className={k.match}>
                  <i className={k.bone} />
                  <i className={k.bone} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
