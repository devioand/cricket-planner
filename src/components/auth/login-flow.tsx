"use client";

// Login and joining are one flow: email, then the code we send, then (the first
// time) a name. Buttons sit right under the fields, not at the bottom of the
// screen, because the phone's keyboard would cover them there.

import { Box, chakra, HStack, Text, VStack } from "@chakra-ui/react";
import { type ComponentProps, type FormEvent, type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LuChevronLeft } from "react-icons/lu";
import { sendCodeAction, type SendCodeResult } from "@/app/login/actions";
import { BrandMark } from "@/components/brand/brand-mark";
import { C, CreaseScreen, HEADING_FONT } from "@/components/hold-the-crease/crease-theme";
import { BigTitle, BusyLabel, PrimaryButton } from "@/components/quick-game/kit";
import { authClient } from "@/lib/auth-client";
import { BRAND } from "@/lib/brand";

type Step = "email" | "code" | "name" | "password";

const Btn = chakra("button");
const Input = chakra("input");

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;
const NO_SIGNAL = "No signal. Check your connection and try again.";

const SEND_ERRORS: Record<Exclude<SendCodeResult, "sent">, string> = {
  "bad-email": "That email doesn’t look right. Check it and try again.",
  "too-many": "That’s a lot of codes. Wait an hour, or use one we already sent.",
  failed: "We couldn’t send the email. Try again in a moment.",
};

// Phones often close the app while someone reads the email, so remember that a
// code is on its way and come back to it.
const PENDING_KEY = "login.pending";
const PENDING_MS = 10 * 60 * 1000;

function readPending(): string | null {
  try {
    const { email, at } = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null") ?? {};
    return typeof email === "string" && Date.now() - at < PENDING_MS ? email : null;
  } catch {
    return null;
  }
}

function writePending(email: string | null) {
  try {
    if (email) localStorage.setItem(PENDING_KEY, JSON.stringify({ email, at: Date.now() }));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // Private mode without storage: they'd just start again.
  }
}

export function LoginFlow({ next, needsName }: { next: string; needsName: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(needsName ? "name" : "email");
  const [email, setEmail] = useState("");
  const [opening, startOpening] = useTransition();

  useEffect(() => {
    const pending = needsName ? null : readPending();
    if (!pending) return;
    setEmail(pending);
    setStep("code");
  }, [needsName]);

  const enter = () =>
    startOpening(() => {
      router.replace(next);
      router.refresh();
    });

  const signedIn = (name: string) => {
    writePending(null);
    if (name) enter();
    else setStep("name");
  };

  return (
    <CreaseScreen>
      <Box pb={10}>
        {step === "email" && (
          <EmailStep
            email={email}
            onEmail={setEmail}
            onSent={() => {
              writePending(email.trim());
              setStep("code");
            }}
            onPassword={() => setStep("password")}
          />
        )}
        {step === "code" && (
          <CodeStep
            email={email.trim()}
            opening={opening}
            onBack={() => {
              writePending(null);
              setStep("email");
            }}
            onSignedIn={signedIn}
          />
        )}
        {step === "name" && <NameStep opening={opening} onDone={enter} />}
        {step === "password" && (
          <PasswordStep
            email={email}
            onEmail={setEmail}
            opening={opening}
            onBack={() => setStep("email")}
            onSignedIn={signedIn}
          />
        )}
      </Box>
    </CreaseScreen>
  );
}

function EmailStep({
  email,
  onEmail,
  onSent,
  onPassword,
}: {
  email: string;
  onEmail: (email: string) => void;
  onSent: () => void;
  onPassword: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return setError("Type your email first.");
    setError(null);
    setSending(true);
    const result = await sendCodeAction(email).catch(() => null);
    setSending(false);
    if (result === "sent") onSent();
    else setError(result ? SEND_ERRORS[result] : NO_SIGNAL);
  };

  const [first, second] = BRAND.wordmark;
  return (
    <Form onSubmit={submit} pt={{ base: 8, md: 16 }}>
      <HStack gap={3} pb={6}>
        <BrandMark size={52} fixedTile={C.line} />
        <Text fontFamily={HEADING_FONT} fontWeight="800" fontSize="24px" letterSpacing="-0.02em">
          {first}
          <chakra.span color={C.gold}>{second}</chakra.span>
        </Text>
      </HStack>
      <VStack align="stretch" gap={3}>
        <BigTitle size="42px">Get your people together</BigTitle>
        <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
          We’ll email you a code to log in. New here? It makes your account too.
        </Text>
      </VStack>
      <TextField
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="you@example.com"
        value={email}
        readOnly={sending}
        onChange={(e) => {
          onEmail(e.target.value);
          setError(null);
        }}
        error={error}
      />
      <PrimaryButton type="submit" busy={sending && "Sending code"}>
        Email me a code
      </PrimaryButton>
      <TextButton onClick={onPassword} disabled={sending}>
        Use a password instead
      </TextButton>
    </Form>
  );
}

function CodeStep({
  email,
  opening,
  onBack,
  onSignedIn,
}: {
  email: string;
  opening: boolean;
  onBack: () => void;
  onSignedIn: (name: string) => void;
}) {
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);
  const input = useRef<HTMLInputElement>(null);
  const busy = checking || opening;

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const check = async (otp: string) => {
    setChecking(true);
    setError(null);
    const { data, error } = await authClient.signIn
      .emailOtp({ email, otp })
      .catch(() => ({ data: null, error: { status: 0, code: undefined } }));
    if (data) return onSignedIn(data.user.name);
    setChecking(false);
    // Keep the digits when it was only the signal, so they can try again.
    if (error?.status === 0) return setError(NO_SIGNAL);
    setCode("");
    setError(
      error?.status === 429
        ? "Too many tries. Wait a minute and try again."
        : error?.code === "TOO_MANY_ATTEMPTS"
          ? "Too many wrong tries. Send a new code below."
          : error?.code === "OTP_EXPIRED"
            ? "That code has run out. Send a new one below."
            : "That code didn’t work. Check the latest email.",
    );
    input.current?.focus();
  };

  const type = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    setError(null);
    if (digits.length === CODE_LENGTH) check(digits);
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    const result = await sendCodeAction(email).catch(() => null);
    setResending(false);
    if (result !== "sent") return setError(result ? SEND_ERRORS[result] : NO_SIGNAL);
    writePending(email);
    setResent(true);
    setWait(RESEND_SECONDS);
    input.current?.focus();
  };

  return (
    <Form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (code.length === CODE_LENGTH && !busy) check(code);
      }}
    >
      <BackButton onClick={onBack} disabled={busy} />
      <VStack align="stretch" gap={3} pt={2}>
        <BigTitle>Check your email</BigTitle>
        <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
          We sent a {CODE_LENGTH}-digit code to{" "}
          <chakra.span color={C.text} fontWeight="500" overflowWrap="anywhere">
            {email}
          </chakra.span>
        </Text>
      </VStack>

      {/* One real field under six drawn boxes, so autofill and paste work. */}
      <Box position="relative">
        <HStack gap={{ base: 2, md: 3 }} aria-hidden="true">
          {Array.from({ length: CODE_LENGTH }, (_, i) => {
            const active = !busy && i === code.length;
            return (
              <Box
                key={i}
                flex="1"
                h="64px"
                borderRadius="16px"
                bg={code[i] ? C.gold : C.surface}
                color={C.ground}
                borderWidth="2px"
                borderColor={error ? C.rose : code[i] || active ? C.gold : C.line}
                display="flex"
                alignItems="center"
                justifyContent="center"
                fontFamily={HEADING_FONT}
                fontWeight="800"
                fontSize="30px"
                transition="background 0.12s, border-color 0.12s"
              >
                {code[i]}
              </Box>
            );
          })}
        </HStack>
        <Input
          ref={input}
          aria-label={`${CODE_LENGTH}-digit code`}
          aria-invalid={!!error}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          readOnly={busy}
          onChange={(e) => type(e.target.value)}
          position="absolute"
          inset={0}
          w="full"
          h="full"
          opacity={0}
          fontSize="16px"
          cursor="text"
        />
      </Box>
      <Message error={error} note={resent ? "Sent again. It’s the same code if the last one still works." : "It lasts 10 minutes. Not there? Look in spam."} />

      <PrimaryButton
        type="submit"
        disabled={code.length < CODE_LENGTH}
        busy={opening ? "Opening" : checking && "Checking"}
      >
        Log in
      </PrimaryButton>
      <TextButton onClick={resend} disabled={busy || resending || wait > 0}>
        {resending ? <BusyLabel size={16}>Sending</BusyLabel> : wait > 0 ? `Send again in ${wait}s` : "Send again"}
      </TextButton>
    </Form>
  );
}

function NameStep({ opening, onDone }: { opening: boolean; onDone: () => void }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Type your name first.");
    setSaving(true);
    setError(null);
    const { error } = await authClient
      .updateUser({ name: name.trim() })
      .catch(() => ({ error: { status: 0 } }));
    if (!error) return onDone();
    setSaving(false);
    setError(error.status === 0 ? NO_SIGNAL : "We couldn’t save your name. Try again.");
  };

  return (
    <Form onSubmit={submit} pt={{ base: 8, md: 16 }}>
      <VStack align="stretch" gap={3}>
        <BigTitle size="42px">You’re in</BigTitle>
        <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
          What do your people call you?
        </Text>
      </VStack>
      <TextField
        label="Your name"
        autoComplete="given-name"
        autoFocus
        maxLength={40}
        placeholder="Your name"
        value={name}
        readOnly={saving || opening}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        error={error}
      />
      <PrimaryButton type="submit" busy={opening ? "Opening" : saving && "Saving"}>
        Let’s play
      </PrimaryButton>
    </Form>
  );
}

function PasswordStep({
  email,
  onEmail,
  opening,
  onBack,
  onSignedIn,
}: {
  email: string;
  onEmail: (email: string) => void;
  opening: boolean;
  onBack: () => void;
  onSignedIn: (name: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError("Type your email and password.");
    setChecking(true);
    setError(null);
    const { data, error } = await authClient.signIn
      .email({ email: email.trim(), password })
      .catch(() => ({ data: null, error: { status: 0 } }));
    if (data) return onSignedIn(data.user.name);
    setChecking(false);
    setError(
      error?.status === 0
        ? NO_SIGNAL
        : error?.status === 429
          ? "Too many tries. Wait a moment and try again."
          : "That didn’t work. If you’ve logged in with a code before, go back and use a code.",
    );
  };

  return (
    <Form onSubmit={submit}>
      <BackButton onClick={onBack} disabled={checking || opening} />
      <VStack align="stretch" gap={3} pt={2}>
        <BigTitle>Use your password</BigTitle>
        <Text fontSize="16px" lineHeight="1.5" color={C.textSoft}>
          For accounts made with a password that haven’t used a code yet.
        </Text>
      </VStack>
      <TextField
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="you@example.com"
        value={email}
        readOnly={checking || opening}
        onChange={(e) => {
          onEmail(e.target.value);
          setError(null);
        }}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        readOnly={checking || opening}
        onChange={(e) => {
          setPassword(e.target.value);
          setError(null);
        }}
        error={error}
      />
      <PrimaryButton type="submit" busy={opening ? "Opening" : checking && "Checking"}>
        Log in
      </PrimaryButton>
    </Form>
  );
}

function Form(props: ComponentProps<typeof chakra.form>) {
  return <chakra.form noValidate display="flex" flexDirection="column" gap={5} {...props} />;
}

function TextField({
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

function Message({ error, note }: { error: string | null; note?: string }) {
  return (
    <Text fontSize="14px" lineHeight="1.45" color={error ? C.roseSoft : C.textMuted} role={error ? "alert" : "status"}>
      {error ?? note}
    </Text>
  );
}

function TextButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <Btn
      type="button"
      onClick={onClick}
      disabled={disabled}
      minH="44px"
      display="flex"
      alignItems="center"
      justifyContent="center"
      gap={2}
      fontSize="15px"
      color={C.textSoft}
      cursor="pointer"
      _disabled={{ color: C.textMuted, cursor: "default" }}
    >
      {children}
    </Btn>
  );
}

function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Btn
      type="button"
      aria-label="Use a different email"
      onClick={onClick}
      disabled={disabled}
      w="44px"
      h="44px"
      borderRadius="full"
      borderWidth="1px"
      borderColor={C.line}
      bg={C.surface}
      color={C.text}
      display="flex"
      alignItems="center"
      justifyContent="center"
      cursor="pointer"
    >
      <LuChevronLeft size={20} />
    </Btn>
  );
}
