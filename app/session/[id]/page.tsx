"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import MentorWorkspace from "@/components/mentor-workspace";

export default function SessionPage() {
  return (
    <Suspense fallback={<div className="workspace" />}>
      <SessionContent />
    </Suspense>
  );
}

function SessionContent() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  return <MentorWorkspace sessionId={id} />;
}
