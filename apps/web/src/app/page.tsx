"use client";

import { CareerWorkspace } from "@/components/career/workspace";
import { StreamProvider } from "@/providers/Stream";
import { useStreamContext } from "@/providers/Stream";
import { Toaster } from "@/components/ui/sonner";
import type { CareerInput, CareerState } from "@/lib/career/types";
import React from "react";

function CareerPilotPage(): React.ReactNode {
  const stream = useStreamContext();

  const handleAnalyze = (input: CareerInput) => {
    stream.submit({ ...input, followupQuestion: "" }, { streamMode: ["values"] });
  };

  const handleFollowup = (question: string) => {
    stream.submit({ followupQuestion: question }, { streamMode: ["values"] });
  };

  return (
    <CareerWorkspace
      state={stream.values as Partial<CareerState>}
      isLoading={stream.isLoading}
      onAnalyze={handleAnalyze}
      onFollowup={handleFollowup}
    />
  );
}

export default function HomePage(): React.ReactNode {
  return (
    <React.Suspense fallback={<div>Loading (layout)...</div>}>
      <Toaster />
      <StreamProvider>
        <CareerPilotPage />
      </StreamProvider>
    </React.Suspense>
  );
}
