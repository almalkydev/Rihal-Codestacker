import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonResponse, errorResponse } from "@/lib/utils";


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ branchId: string }> }
) {
  const { branchId } = await params;


  const branch = await prisma.branch.findUnique({ 
    where: { id: branchId },
    select: { id: true, name: true }
  });
  
  if (!branch) {
    return errorResponse("Branch not found", 404);
  }


  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);


  const appointments = await prisma.appointment.findMany({
    where: {
      branchId,
      status: {
        in: ["BOOKED", "CHECKED_IN"] // Active appointments in queue
      },
      slot: {
        date: {
          gte: today,
          lt: tomorrow
        }
      }
    },
    orderBy: [
      { slot: { date: "asc" } },
      { slot: { startTime: "asc" } }
    ],
    include: {
      slot: {
        select: {
          date: true,
          startTime: true,
          endTime: true
        }
      },
      serviceType: {
        select: {
          id: true,
          name: true
        }
      },
      customer: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });


  const queueData = appointments.map((appointment, index) => ({
    position: index + 1,
    appointmentId: appointment.id,
    customerId: appointment.customer.id,
    customerName: appointment.customer.name,
    serviceType: appointment.serviceType.name,
    status: appointment.status,
    slotTime: appointment.slot?.startTime,
    estimatedWaitTime: index * 15 // Rough estimate: 15 minutes per person ahead
  }));

  return jsonResponse({
    branch: {
      id: branch.id,
      name: branch.name
    },
    date: today.toISOString().split('T')[0],
    totalInQueue: queueData.length,
    queue: queueData
  });
}
