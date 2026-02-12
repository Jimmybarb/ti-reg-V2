import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface WeeklyReportRequest {
  startDate: string;
  endDate: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("Missing authorization header");
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const token = authHeader.replace("Bearer ", "");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      console.error("Auth error:", userError);
      return new Response(JSON.stringify({ error: "Unauthorized", details: userError }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("User authenticated:", user.id);

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { startDate, endDate }: WeeklyReportRequest = await req.json();
    console.log("Date range:", startDate, "to", endDate);

    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("email")
      .eq("id", user.id)
      .maybeSingle();

    const userEmail = profile?.email || user.email;

    if (!userEmail) {
      return new Response(
        JSON.stringify({ error: "User email not found" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: timeEntries } = await supabaseClient
      .from("time_entries")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", startDate)
      .lte("date", endDate)
      .not("end_time", "is", null)
      .order("date", { ascending: true });

    const { data: dailyNotes } = await supabaseClient
      .from("daily_notes")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", startDate)
      .lte("date", endDate)
      .order("date", { ascending: true });

    const csvData = generateCSV(timeEntries || [], dailyNotes || []);

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          error:
            "Email service not configured. Please set RESEND_API_KEY in your Supabase project secrets.",
          csv: csvData,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Time Tracker <timetracker@ti-reg.org>",
        to: userEmail,
        subject: `Weekly Time Report - ${startDate} to ${endDate}`,
        html: generateEmailHTML(timeEntries || [], dailyNotes || [], startDate, endDate),
        attachments: [
          {
            filename: `weekly-report-${startDate}-to-${endDate}.csv`,
            content: btoa(csvData),
          },
        ],
      }),
    });

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      return new Response(
        JSON.stringify({ error: `Failed to send email: ${errorText}` }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Weekly report sent to ${userEmail}`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

function generateCSV(timeEntries: any[], dailyNotes: any[]): string {
  const dayNames = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const dates = Array.from(
    new Set(timeEntries.map((entry) => entry.date))
  ).sort();

  if (dates.length === 0 && dailyNotes.length > 0) {
    dates.push(...dailyNotes.map((note) => note.date));
  }

  const lines = [
    "Date,Day,Norm Time (hours),Drive Time (hours),Overtime (hours),Total (hours),Network Number,Notes",
  ];

  for (const date of dates) {
    const dateObj = new Date(date + "T00:00:00");
    const dayIndex = (dateObj.getDay() + 6) % 7;
    const dayName = dayNames[dayIndex];

    const dayEntries = timeEntries.filter((entry) => entry.date === date);
    const dayNote = dailyNotes.find((note) => note.date === date);

    const normSeconds = dayEntries
      .filter((e) => e.time_type === "norm")
      .reduce((sum, e) => sum + e.duration_seconds, 0);

    const driveSeconds = dayEntries
      .filter((e) => e.time_type === "drive")
      .reduce((sum, e) => sum + e.duration_seconds, 0);

    const overtimeSeconds = dayEntries
      .filter((e) => e.time_type === "overtime")
      .reduce((sum, e) => sum + e.duration_seconds, 0);

    const totalSeconds = normSeconds + driveSeconds + overtimeSeconds;

    const norm = (normSeconds / 3600).toFixed(2);
    const drive = (driveSeconds / 3600).toFixed(2);
    const overtime = (overtimeSeconds / 3600).toFixed(2);
    const total = (totalSeconds / 3600).toFixed(2);

    const networkNumber = dayNote?.network_number || "";
    const noteText = dayNote?.note_text || "";

    lines.push(
      `${date},${dayName},${norm},${drive},${overtime},${total},"${networkNumber}","${noteText}"`
    );
  }

  return lines.join("\n");
}

function generateEmailHTML(
  timeEntries: any[],
  dailyNotes: any[],
  startDate: string,
  endDate: string
): string {
  const dayNames = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const dates = Array.from(
    new Set(timeEntries.map((entry) => entry.date))
  ).sort();

  if (dates.length === 0 && dailyNotes.length > 0) {
    dates.push(...dailyNotes.map((note) => note.date));
  }

  let totalNorm = 0;
  let totalDrive = 0;
  let totalOvertime = 0;

  const rows = dates
    .map((date) => {
      const dateObj = new Date(date + "T00:00:00");
      const dayIndex = (dateObj.getDay() + 6) % 7;
      const dayName = dayNames[dayIndex];

      const dayEntries = timeEntries.filter((entry) => entry.date === date);
      const dayNote = dailyNotes.find((note) => note.date === date);

      const normSeconds = dayEntries
        .filter((e) => e.time_type === "norm")
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const driveSeconds = dayEntries
        .filter((e) => e.time_type === "drive")
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const overtimeSeconds = dayEntries
        .filter((e) => e.time_type === "overtime")
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      totalNorm += normSeconds;
      totalDrive += driveSeconds;
      totalOvertime += overtimeSeconds;

      const norm = (normSeconds / 3600).toFixed(2);
      const drive = (driveSeconds / 3600).toFixed(2);
      const overtime = (overtimeSeconds / 3600).toFixed(2);
      const total = ((normSeconds + driveSeconds + overtimeSeconds) / 3600).toFixed(2);

      const networkInfo =
        dayNote?.network_number || dayNote?.note_text
          ? `<br><small style="color: #666;">${
              dayNote.network_number ? `${dayNote.network_number} - ` : ""
            }${dayNote.note_text || ""}</small>`
          : "";

      return `
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">${date}</td>
          <td style="padding: 12px; border: 1px solid #ddd;">${dayName}</td>
          <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${norm}</td>
          <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${drive}</td>
          <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${overtime}</td>
          <td style="padding: 12px; border: 1px solid #ddd; text-align: right; font-weight: bold;">${total}</td>
          <td style="padding: 12px; border: 1px solid #ddd;">${networkInfo}</td>
        </tr>
      `;
    })
    .join("");

  const grandTotal = ((totalNorm + totalDrive + totalOvertime) / 3600).toFixed(2);

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
      <div style="max-width: 800px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #2563eb;">Weekly Time Report</h1>
        <p style="color: #666; font-size: 14px;">Report period: ${startDate} to ${endDate}</p>

        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <thead>
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 12px; border: 1px solid #ddd; text-align: left;">Date</th>
              <th style="padding: 12px; border: 1px solid #ddd; text-align: left;">Day</th>
              <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">Norm (hrs)</th>
              <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">Drive (hrs)</th>
              <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">Overtime (hrs)</th>
              <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">Total (hrs)</th>
              <th style="padding: 12px; border: 1px solid #ddd; text-align: left;">Notes</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr style="background-color: #f9fafb; font-weight: bold;">
              <td colspan="2" style="padding: 12px; border: 1px solid #ddd;">TOTAL</td>
              <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${(totalNorm / 3600).toFixed(2)}</td>
              <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${(totalDrive / 3600).toFixed(2)}</td>
              <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${(totalOvertime / 3600).toFixed(2)}</td>
              <td style="padding: 12px; border: 1px solid #ddd; text-align: right; background-color: #dbeafe;">${grandTotal}</td>
              <td style="padding: 12px; border: 1px solid #ddd;"></td>
            </tr>
          </tfoot>
        </table>

        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          A CSV file is attached to this email which you can open in Google Sheets.
        </p>
      </div>
    </body>
    </html>
  `;
}
