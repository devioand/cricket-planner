"use client";

import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import { useServerInsertedHTML } from "next/navigation";
import { type ReactNode, useState } from "react";

/**
 * Pages arrive in pieces behind their loading screens. Left alone, the styling
 * library writes its styles in the middle of each piece, where React doesn't
 * expect them, and React then throws the piece away and draws it again. This
 * sends the styles ahead of each piece instead.
 */
export function StylesRegistry({ children }: { children: ReactNode }) {
  const [{ cache, flush }] = useState(() => {
    const cache = createCache({ key: "css" });
    cache.compat = true;
    const insert = cache.insert;
    let added: { name: string; isGlobal: boolean }[] = [];
    cache.insert = (...args) => {
      const [selector, { name }] = args;
      if (cache.inserted[name] === undefined) added.push({ name, isGlobal: !selector });
      return insert(...args);
    };
    const flush = () => {
      const styles = added;
      added = [];
      return styles;
    };
    return { cache, flush };
  });

  useServerInsertedHTML(() => {
    const styles = flush();
    if (styles.length === 0) return null;
    const cssOf = (name: string) => {
      const css = cache.inserted[name];
      return typeof css === "string" ? css : "";
    };
    // Page-wide styles keep a tag each, so the browser doesn't take them for a
    // component's own.
    const own = styles.filter((s) => !s.isGlobal).map((s) => s.name);
    return (
      <>
        {styles
          .filter((s) => s.isGlobal)
          .map(({ name }) => (
            <style
              key={name}
              data-emotion={`${cache.key}-global ${name}`}
              dangerouslySetInnerHTML={{ __html: cssOf(name) }}
            />
          ))}
        {own.length > 0 && (
          <style
            data-emotion={`${cache.key} ${own.join(" ")}`}
            dangerouslySetInnerHTML={{ __html: own.map(cssOf).join("") }}
          />
        )}
      </>
    );
  });

  return <CacheProvider value={cache}>{children}</CacheProvider>;
}
