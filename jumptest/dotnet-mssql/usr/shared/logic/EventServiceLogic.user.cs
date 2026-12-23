
using System;


namespace jumptest
{
   
    public interface IEventServiceUserLogic : IEventServiceLogic
    {
        // User-defined methods
    }

    public class EventServiceUserLogic : EventServiceLogic, IEventServiceUserLogic
    {
        public EventServiceUserLogic()
        {
           
        }
        
    }
}

