"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useGrade } from "@/lib/grade";

export default function GradeInicio() {
  const router = useRouter();
  const { base } = useGrade();
  useEffect(() => {
    router.replace(`${base}/restricoes`);
  }, [router, base]);
  return null;
}
