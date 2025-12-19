import { useState, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";

export const useDatabase = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Insert a record
  const insert = useCallback(
    async (table: string, data: any) => {
      setLoading(true);
      setError(null);
      try {
        const { data: result, error: err } = await supabase
          .from(table)
          .insert([data]);
        if (err) throw err;
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Fetch records
  const fetch = useCallback(
    async (table: string, filter?: { column: string; value: any }) => {
      setLoading(true);
      setError(null);
      try {
        let query = supabase.from(table).select("*");
        if (filter) {
          query = query.eq(filter.column, filter.value);
        }
        const { data, error: err } = await query;
        if (err) throw err;
        return data;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Update a record
  const update = useCallback(
    async (table: string, id: string, data: any) => {
      setLoading(true);
      setError(null);
      try {
        const { data: result, error: err } = await supabase
          .from(table)
          .update(data)
          .eq("id", id);
        if (err) throw err;
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Delete a record
  const remove = useCallback(
    async (table: string, id: string) => {
      setLoading(true);
      setError(null);
      try {
        const { error: err } = await supabase
          .from(table)
          .delete()
          .eq("id", id);
        if (err) throw err;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { insert, fetch, update, remove, loading, error };
};
