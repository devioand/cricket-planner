"use client";

import { ChakraProvider } from "@chakra-ui/react";
import { ColorModeProvider, type ColorModeProviderProps } from "./color-mode";
import { system } from "../theme";
import { QueryProvider } from "@/lib/query/query-provider";
import { MyFaces } from "@/components/people/faces";
import { StylesRegistry } from "./styles-registry";

export function Provider({ children, ...props }: ColorModeProviderProps) {
  return (
    <QueryProvider>
      <StylesRegistry>
        <ChakraProvider value={system}>
          <ColorModeProvider forcedTheme="dark" {...props}>
            <MyFaces>{children}</MyFaces>
          </ColorModeProvider>
        </ChakraProvider>
      </StylesRegistry>
    </QueryProvider>
  );
}
