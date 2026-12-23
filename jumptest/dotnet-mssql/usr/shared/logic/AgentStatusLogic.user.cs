
using System;


namespace jumptest
{
   
    public interface IAgentStatusUserLogic : IAgentStatusLogic
    {
        // User-defined methods
    }

    public class AgentStatusUserLogic : AgentStatusLogic, IAgentStatusUserLogic
    {
        public AgentStatusUserLogic()
        {
           
        }
        
    }
}

