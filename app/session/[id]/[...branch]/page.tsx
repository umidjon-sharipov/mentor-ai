"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import MentorWorkspace from "@/components/mentor-workspace";

export default function DeepBranchPage() {
  return (
    <Suspense fallback={<div className="workspace" />}>
      <DeepBranchContent />
    </Suspense>
  );
}

function DeepBranchContent() {
  const params = useParams<{ id: string; branch: string[] }>();
  return <MentorWorkspace sessionId={params.id} initialBranchId={params.branch.at(-1)} />;
}
