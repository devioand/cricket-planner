"use client";

// Type in a whole innings, for when nobody was tapping every ball, or to put a
// wrong score right.

import { Box, chakra, HStack, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import { LuMinus, LuPlus } from "react-icons/lu";
import { BigTitle, PrimaryButton, TopBar } from "@/components/quick-game/kit";
import {
  C,
  CreaseFooter,
  CreaseScreen,
  HEADING_FONT,
} from "@/components/hold-the-crease/crease-theme";
import { ballsToOvers, oversToBalls } from "@/contexts/tournament-context/algorithms/cricket-stats";
import type { Score } from "@/lib/cup/match-day";

const Btn = chakra("button");
const Input = chakra("input");

export function ScoreForm({
  title,
  initial,
  maxOvers,
  maxWickets,
  onCancel,
  onSave,
}: {
  title: string;
  initial: Score;
  maxOvers: number;
  maxWickets: number;
  onCancel: () => void;
  onSave: (score: Score) => void;
}) {
  const [runs, setRuns] = useState(initial.runs === 0 ? "" : String(initial.runs));
  const [wickets, setWickets] = useState(initial.wickets);
  const [balls, setBalls] = useState(oversToBalls(initial.overs));
  const value = Number(runs);
  const valid = runs.trim() !== "" && Number.isInteger(value) && Math.abs(value) < 2000;

  return (
    <CreaseScreen>
      <TopBar onBack={onCancel} label="Type the total" />
      <chakra.form
        display="contents"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSave({ runs: value, wickets, overs: ballsToOvers(balls) });
        }}
      >
        <VStack align="stretch" gap={5} py={4}>
          <BigTitle>{title}</BigTitle>
          <VStack align="stretch" gap={2}>
            <Text as="label" fontSize="15px" color={C.textMuted}>
              Runs
              <Input
                autoFocus
                // The phone's number pad has no minus sign, and a total can be
                // negative where a wicket costs runs.
                inputMode={initial.runs < 0 ? "text" : "numeric"}
                value={runs}
                onChange={(e) => setRuns(e.target.value.replace(/[^\d-]/g, "").slice(0, 5))}
                display="block"
                w="full"
                h="92px"
                mt={2}
                textAlign="center"
                borderRadius="20px"
                bg={C.surface}
                borderWidth="1px"
                borderColor={C.line}
                color={C.text}
                fontFamily={HEADING_FONT}
                fontWeight="800"
                fontSize="56px"
                outline="none"
                _focusVisible={{ borderColor: C.gold }}
              />
            </Text>
            <Btn
              type="button"
              alignSelf="center"
              minH="44px"
              px={4}
              fontSize="14px"
              color={C.textMuted}
              cursor="pointer"
              onClick={() => setRuns((r) => (r.startsWith("-") ? r.slice(1) : `-${r}`))}
            >
              {runs.startsWith("-") ? "Make it plus" : "Below zero? Make it minus"}
            </Btn>
          </VStack>
          <Stepper label="Wickets" value={wickets} text={String(wickets)} min={0} max={maxWickets} onChange={setWickets} />
          <Stepper
            label="Overs"
            value={balls}
            text={ballsToOvers(balls).toFixed(1)}
            min={0}
            max={maxOvers * 6}
            onChange={setBalls}
            hint="One step is one ball"
          />
        </VStack>
        <CreaseFooter>
          <PrimaryButton disabled={!valid} onClick={() => valid && onSave({ runs: value, wickets, overs: ballsToOvers(balls) })}>
            Use this score
          </PrimaryButton>
        </CreaseFooter>
      </chakra.form>
    </CreaseScreen>
  );
}

export function Stepper({
  label,
  hint,
  value,
  text,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  text: string;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <HStack gap={3} pl={4} pr={2} minH="68px" borderRadius="16px" bg={C.surface}>
      <Box flex="1" minW={0}>
        <Text fontSize="17px" fontWeight="500">
          {label}
        </Text>
        {hint && (
          <Text fontSize="13px" color={C.textMuted}>
            {hint}
          </Text>
        )}
      </Box>
      <HStack gap={1}>
        {([-1, 1] as const).map((d) => {
          const next = value + d;
          const button = (
            <Btn
              key={d}
              type="button"
              aria-label={d < 0 ? `Fewer ${label.toLowerCase()}` : `More ${label.toLowerCase()}`}
              disabled={next < min || next > max}
              onClick={() => onChange(next)}
              w="48px"
              h="48px"
              borderRadius="14px"
              bg={C.raised}
              color={C.text}
              display="grid"
              placeItems="center"
              cursor="pointer"
              css={{ touchAction: "manipulation" }}
              _disabled={{ opacity: 0.35, cursor: "not-allowed" }}
            >
              {d < 0 ? <LuMinus size={20} /> : <LuPlus size={20} />}
            </Btn>
          );
          return d < 0 ? (
            <HStack key="less" gap={1}>
              {button}
              <Text minW="52px" textAlign="center" fontFamily={HEADING_FONT} fontWeight="800" fontSize="24px" fontVariantNumeric="tabular-nums" aria-live="polite">
                {text}
              </Text>
            </HStack>
          ) : (
            button
          );
        })}
      </HStack>
    </HStack>
  );
}
