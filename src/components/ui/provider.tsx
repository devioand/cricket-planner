"use client";

import { ChakraProvider } from "@chakra-ui/react";
import { ColorModeProvider, type ColorModeProviderProps } from "./color-mode";
import { system } from "../theme";
import { QueryProvider } from "@/lib/query/query-provider";
import { StylesRegistry } from "./styles-registry";

export function Provider(props: ColorModeProviderProps) {
  return (
    <QueryProvider>
      <StylesRegistry>
        <ChakraProvider value={system}>
          <ColorModeProvider forcedTheme="dark" {...props} />
        </ChakraProvider>
      </StylesRegistry>
    </QueryProvider>
  );
}
