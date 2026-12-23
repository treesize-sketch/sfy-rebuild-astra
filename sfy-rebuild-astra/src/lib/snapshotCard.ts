export function cardFields(input: {score?: unknown; age?: unknown; label?: unknown}) {
  function integer(value: unknown, min: number, max: number) {
    return typeof value==="string" && /^(0|[1-9]\d{0,2})$/.test(value) && Number(value)>=min && Number(value)<=max ? value : "";
  }
  const score=integer(input.score,0,100);
  const age=score ? integer(input.age,1,120) : "";
  const label=score && typeof input.label==="string" && ["Strong & resilient","Solid base","Room to build"].includes(input.label) ? input.label : "";
  return {score,age,label};
}
