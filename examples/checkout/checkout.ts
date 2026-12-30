import { pay } from "./payment";
export const checkout = (total: number) => pay(total);
