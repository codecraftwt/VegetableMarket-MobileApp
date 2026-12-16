import { navigate } from './navigationRef';

// Open the screen a notification points to, using the ids in its data.
// Falls back to the notifications list when there is nothing to open.
export const openNotificationTarget = (data = {}, roleId) => {
  const orderId = data.order_id ? Number(data.order_id) : null;
  const ticketId = data.ticket_id ? Number(data.ticket_id) : null;

  if (ticketId) {
    navigate('TicketDetails', { ticketId });
    return true;
  }
  if (orderId) {
    if (roleId === 2) {
      navigate('FarmerOrderDetails', { orderId });
    } else if (roleId === 4) {
      navigate('AssignedDeliveryDetails', { orderId });
    } else {
      // Customer order details needs the full order object; the list has it
      navigate('MyOrders', { highlightOrderId: orderId });
    }
    return true;
  }
  return false;
};
