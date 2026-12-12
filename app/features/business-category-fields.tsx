"use client";

import { useState } from "react";
import { categories } from "../home-data";

export const otherBusinessCategory = "default";
const maxCategoryLength = 80;

export function readBusinessCategory(fields: FormData) {
  const category = String(fields.get("category") ?? "");
  if (category !== otherBusinessCategory) {
    return categories.some(({ id }) => id === category) ? { category, customCategory: "" } : null;
  }
  const customCategory = String(fields.get("customCategory") ?? "").trim().replace(/\s+/g, " ")
    .toLocaleLowerCase("en-PH").replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase("en-PH"));
  return customCategory && customCategory.length <= maxCategoryLength ? { category, customCategory } : null;
}

export function BusinessCategoryFields({ initialCategory = "", initialCustomCategory = "" }: {
  initialCategory?: string;
  initialCustomCategory?: string;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [customCategory, setCustomCategory] = useState(initialCustomCategory);

  return <div className="business-category-fields">
    <label>Category
      <select name="category" value={category} onChange={(event) => setCategory(event.target.value)} required>
        <option value="">Select a category</option>
        {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        <option value={otherBusinessCategory}>Default</option>
      </select>
    </label>
    {category === otherBusinessCategory && <label>Specify your business category
      <input name="customCategory" value={customCategory} onChange={(event) => setCustomCategory(event.target.value)}
        placeholder="e.g. Computer shop" maxLength={maxCategoryLength} pattern={String.raw`.*\S.*`} required />
    </label>}
  </div>;
}
