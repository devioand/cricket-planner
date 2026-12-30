"use client";

import { chakra, Text } from "@chakra-ui/react";
import type { ComponentProps } from "react";
import { C } from "@/components/hold-the-crease/crease-theme";

const Input = chakra("input");

/** A labelled text field, with its problem written underneath. */
export function TextField({
  label,
  error,
  ...input
}: { label: string; error?: string | null } & ComponentProps<typeof Input>) {
  return (
    <chakra.label display="flex" flexDirection="column" gap={2}>
      <Text as="span" fontSize="14px" color={C.textMuted}>
        {label}
      </Text>
      <Input
        type="text"
        {...input}
        aria-invalid={!!error}
        w="full"
        h="58px"
        px={4}
        borderRadius="18px"
        bg={C.surface}
        borderWidth="2px"
        borderColor={error ? C.rose : C.line}
        color={C.text}
        fontSize="18px"
        outline="none"
        _placeholder={{ color: C.roseSoft }}
        _focusVisible={{ borderColor: C.gold }}
      />
      {error && <Message error={error} />}
    </chakra.label>
  );
}

export function Message({ error, note }: { error: string | null; note?: string }) {
  return (
    <Text fontSize="14px" lineHeight="1.45" color={error ? C.roseSoft : C.textMuted} role={error ? "alert" : "status"}>
      {error ?? note}
    </Text>
  );
}
