"use client";

import { useStream } from "@langchain/langgraph-sdk/react";
import { type Message } from "@langchain/langgraph-sdk";
import type { UIMessage } from "@langchain/langgraph-sdk/react-ui";
import React, {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";

import type { CareerState } from "@/lib/career/types";

export type StateType = Partial<CareerState> & {
  messages?: Message[];
  ui?: UIMessage[];
};

const useTypedStream = useStream<
  StateType,
  {
    UpdateType: Partial<CareerState> & {
      messages?: Message[] | Message | string;
    };
  }
>;

type StreamContextType = ReturnType<typeof useTypedStream>;
const StreamContext = createContext<StreamContextType | undefined>(undefined);

const DEFAULT_API_URL = "http://localhost:2024";
const DEFAULT_ASSISTANT_ID = "career-pilot";

async function graphIsReachable(apiUrl: string): Promise<boolean> {
  try {
    return (await fetch(`${apiUrl}/info`)).ok;
  } catch {
    return false;
  }
}

export function StreamProvider({ children }: { children: ReactNode }) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;
  const assistantId =
    process.env.NEXT_PUBLIC_ASSISTANT_ID || DEFAULT_ASSISTANT_ID;
  const [threadId, setThreadId] = useState<string | null>(null);
  const stream = useTypedStream({
    apiUrl,
    assistantId,
    threadId,
    onThreadId: setThreadId,
  });

  useEffect(() => {
    graphIsReachable(apiUrl).then((ok) => {
      if (!ok) {
        toast.error("分析服务尚未启动", {
          description: `请先运行 LangGraph 服务：${apiUrl}`,
          duration: 8000,
          closeButton: true,
        });
      }
    });
  }, [apiUrl]);

  return (
    <StreamContext.Provider value={stream}>{children}</StreamContext.Provider>
  );
}

export function useStreamContext(): StreamContextType {
  const context = useContext(StreamContext);
  if (!context) {
    throw new Error("useStreamContext must be used within StreamProvider");
  }
  return context;
}
