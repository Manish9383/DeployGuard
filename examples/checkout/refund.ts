import { pay } from "./payment";
export const refund = (total: number) => pay(-total);
